#include <array>
#include <atomic>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <iomanip>
#include <iostream>
#include <random>
#include <string>
#include <thread>

enum class ActionStep : uint8_t {
    TERMINAL_DATA    = 0, // 20%: Raw Terminal Relay Anchor
    PERTURB_SHEAR    = 1, // 80% Action 1: Spike gravitational/volatility shear
    DIVERGE_PATH     = 2, // 80% Action 2: Force multi-branch trajectory divergence
    TIGHTEN_MANIFOLD = 3, // 80% Action 3: Compress constraint/purity margin
    INVERT_DUALITY   = 4  // 80% Action 4: Trigger M-theory S-duality glide
};

struct FeederPacket {
    uint64_t seq;
    ActionStep step;
    uint8_t worker_target; // 1 = LLM, 2 = Rare Earth, 3 = Trading
    double gravity_shear;
    double path_uncertainty;
    double constraint_tension;
};

template <size_t Capacity = 1024>
class alignas(64) ActionWaterfallFeeder {
    static_assert((Capacity & (Capacity - 1)) == 0, "Capacity must be a power of 2");
public:
    bool push(const FeederPacket& pkt) {
        const size_t head = head_.load(std::memory_order_relaxed);
        const size_t next = (head + 1) & (Capacity - 1);
        if (next == tail_.load(std::memory_order_acquire)) return false;
        buffer_[head] = pkt;
        head_.store(next, std::memory_order_release);
        return true;
    }

    bool pop(FeederPacket& out) {
        const size_t tail = tail_.load(std::memory_order_relaxed);
        if (tail == head_.load(std::memory_order_acquire)) return false;
        out = buffer_[tail];
        tail_.store((tail + 1) & (Capacity - 1), std::memory_order_release);
        return true;
    }

    // 20%: Reads live Terminal line and maps to Worker 1 (LLM), 2 (Rare Earth), or 3 (Trading)
    FeederPacket ingest_terminal(uint64_t seq, const std::string& line) {
        uint8_t target = 1;
        if (line.find("MES") != std::string::npos || line.find("MNQ") != std::string::npos ||
            line.find("MCL") != std::string::npos || line.find("trade") != std::string::npos) {
            target = 3;
        } else if (line.find("Dy") != std::string::npos || line.find("Tb") != std::string::npos ||
                   line.find("MREC") != std::string::npos || line.find("oxide") != std::string::npos) {
            target = 2;
        }
        double base = std::clamp(static_cast<double>(line.size()) / 200.0, 0.10, 0.30);
        return {seq, ActionStep::TERMINAL_DATA, target, base, base * 0.9, base * 0.8};
    }

    // 80%: Converts that Terminal data anchor into 4 concrete Action Steps
    FeederPacket turn_into_action(uint64_t seq, const FeederPacket& anchor, int idx, std::mt19937_64& rng) {
        std::uniform_real_distribution<double> boost(1.8, 3.2);
        double mult = boost(rng);
        ActionStep action_type = static_cast<ActionStep>((idx % 4) + 1);

        double s = anchor.gravity_shear    * (action_type == ActionStep::PERTURB_SHEAR    ? mult : 1.2);
        double u = anchor.path_uncertainty * (action_type == ActionStep::DIVERGE_PATH     ? mult : 1.2);
        double t = anchor.constraint_tension * (action_type == ActionStep::TIGHTEN_MANIFOLD ? mult : 1.2);
        if (action_type == ActionStep::INVERT_DUALITY) { s *= 0.6; u *= 2.5; t *= 1.8; }

        return {seq, action_type, anchor.worker_target, s, u, t};
    }

private:
    std::array<FeederPacket, Capacity> buffer_{};
    alignas(64) std::atomic<size_t> head_{0};
    alignas(64) std::atomic<size_t> tail_{0};
};

int main(int argc, char* argv[]) {
    ActionWaterfallFeeder<1024> ring;
    std::mt19937_64 rng(2026);
    std::atomic<bool> running{true};
    bool live_pipe = (argc > 1 && std::string(argv[1]) == "--pipe");

    std::cout << "=== Terminal Relay (20%) -> Action Step Engine (80%) Online ===\n";

    std::thread producer([&]() {
        uint64_t seq = 0;
        if (live_pipe) {
            std::string line;
            while (std::getline(std::cin, line)) {
                if (line.empty()) continue;
                FeederPacket anchor = ring.ingest_terminal(++seq, line);
                ring.push(anchor);
                for (int i = 0; i < 4; ++i) {
                    ring.push(ring.turn_into_action(++seq, anchor, i, rng));
                }
            }
        } else {
            const char* sample_feeds[] = {"MES orderflow pulse", "Dy_Tb oxide separation", "LLM superposition sweep"};
            for (const char* feed : sample_feeds) {
                FeederPacket anchor = ring.ingest_terminal(++seq, feed);
                ring.push(anchor);
                for (int i = 0; i < 4; ++i) {
                    ring.push(ring.turn_into_action(++seq, anchor, i, rng));
                }
            }
        }
        running.store(false, std::memory_order_release);
    });

    std::thread consumer([&]() {
        FeederPacket pkt{};
        while (running.load(std::memory_order_acquire) || ring.pop(pkt)) {
            if (pkt.seq == 0 && !ring.pop(pkt)) {
                std::this_thread::sleep_for(std::chrono::milliseconds(2));
                continue;
            }
            const char* worker = (pkt.worker_target == 1) ? "WORKER_1_LLM"
                               : (pkt.worker_target == 2) ? "WORKER_2_RARE_EARTH"
                                                          : "WORKER_3_TRADING";
            const char* label  = (pkt.step == ActionStep::TERMINAL_DATA)    ? "TERM_DATA (20%)"
                               : (pkt.step == ActionStep::PERTURB_SHEAR)    ? "ACT:PERTURB_SHEAR"
                               : (pkt.step == ActionStep::DIVERGE_PATH)     ? "ACT:DIVERGE_PATH "
                               : (pkt.step == ActionStep::TIGHTEN_MANIFOLD) ? "ACT:TIGHT_MANIFLD"
                                                                            : "ACT:INVERT_DUAL  ";

            std::cout << "[SEQ " << std::setw(2) << pkt.seq << "] " << label
                      << " -> " << std::left << std::setw(19) << worker << std::right
                      << " | Shear: " << std::fixed << std::setprecision(2) << pkt.gravity_shear
                      << " | Uncert: " << pkt.path_uncertainty
                      << " | Tension: " << pkt.constraint_tension << "\n";
            pkt.seq = 0;
        }
    });

    producer.join();
    consumer.join();
    return 0;
}
