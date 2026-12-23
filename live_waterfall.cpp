#include <iostream>
#include <fstream>
#include <string>
#include <chrono>
#include <thread>
#include <cstdio>
#include <cmath>
#include <ctime>

std::string exec_cmd(const char* cmd) {
    char buffer[256];
    std::string result;
    FILE* pipe = popen(cmd, "r");
    if (!pipe) return "";
    while (fgets(buffer, sizeof(buffer), pipe) != nullptr) result += buffer;
    pclose(pipe);
    return result;
}

std::string now_iso() {
    std::time_t t = std::time(nullptr);
    char buf[64];
    std::strftime(buf, sizeof(buf), "%Y-%m-%d %H:%M:%S", std::localtime(&t));
    return std::string(buf);
}

double read_only_mnq_price() {
    std::string out = exec_cmd("python3 -c 'import yfinance as yf; df=yf.download(\"MNQ=F\",period=\"1d\",interval=\"1m\",progress=False); print(float(df[\"Close\"].iloc[-1].iloc[0]) if not df.empty else 0.0)' 2>/dev/null");
    try { return std::stod(out); } catch (...) { return 0.0; }
}

std::string query_local_llama(const std::string& prompt) {
    std::string cmd = "/Users/javanchandler/projects/llama/llama-completion -m /Users/javanchandler/projects/llama/models/model.gguf -n 64 --temp 0.2 -p \"" + prompt + "\" 2>/dev/null | tail -n 3";
    std::string res = exec_cmd(cmd.c_str());
    while (!res.empty() && (res.back() == '\n' || res.back() == '\r')) res.pop_back();
    return res;
}

void evolve_repo(int cycle, double mnq, double delta, double altitude, const std::string& insight) {
    std::string ts = now_iso();
    {
        std::ofstream jf("mission_ledger.json");
        jf << "{\n"
           << "  \"updated_at\": \"" << ts << "\",\n"
           << "  \"cycle\": " << cycle << ",\n"
           << "  \"read_only_mnq\": " << mnq << ",\n"
           << "  \"mnq_delta\": " << delta << ",\n"
           << "  \"orbital_altitude_km\": " << altitude << ",\n"
           << "  \"llama_synthesis\": \"" << insight << "\"\n"
           << "}\n";
    }
    {
        std::ofstream rf("README.md");
        rf << "# orbital-mission-sandbox\n\n"
           << "Autonomous C++ Orbital Waterfall Engine (`brain` + `llama.cpp` + read-only `MNQ` telemetry).\n\n"
           << "## Live Evolving State\n"
           << "- **Last Sync:** `" << ts << "`\n"
           << "- **Cycle:** `" << cycle << "`\n"
           << "- **Read-Only MNQ:** `" << mnq << "` (`dP=" << delta << "`)\n"
           << "- **Orbital Altitude:** `" << altitude << " km`\n"
           << "- **Local Llama Synthesis:** " << (insight.empty() ? "Standby" : insight) << "\n";
    }
    std::string git_cmd = "git add live_waterfall.cpp mission_ledger.json README.md && git commit -m \"Cycle " + std::to_string(cycle) + ": evolve orbital telemetry\" >/dev/null 2>&1 && git push >/dev/null 2>&1";
    exec_cmd(git_cmd.c_str());
}

int main() {
    std::cout << "=== ORBITAL CONTINUOUS WATERFALL LOOP ONLINE (READ-ONLY MNQ + LLAMA + GIT SYNC) ===\n";
    double prev_mnq = 0.0;
    int cycle = 0;
    std::string last_insight = "Initializing local Qwen2.5-1.5B orbital synthesis...";

    while (true) {
        ++cycle;
        double mnq = read_only_mnq_price();
        double delta = (prev_mnq > 0.0 && mnq > 0.0) ? (mnq - prev_mnq) : 0.0;
        if (mnq > 0.0) prev_mnq = mnq;
        double altitude = 400.0 + std::abs(delta) * 2.5;

        std::cout << "\n[CYCLE " << cycle << "] READ-ONLY MNQ=" << mnq << " (dP=" << delta << ") | Alt=" << altitude << "km\n";

        if (cycle == 1 || cycle % 5 == 0) {
            std::string s = query_local_llama("State one concise orbital telemetry observation for MNQ delta " + std::to_string(delta) + ":");
            if (!s.empty()) last_insight = s;
            std::cout << "  -> [WORKER 1: LLAMA LOCAL] " << last_insight << "\n";
        }

        if (cycle == 1 || cycle % 5 == 0) {
            evolve_repo(cycle, mnq, delta, altitude, last_insight);
            std::cout << "  -> [GIT SYNC] Committed & pushed Cycle " << cycle << " to Javan2297/orbital-mission-sandbox\n";
        }

        std::cout.flush();
        std::this_thread::sleep_for(std::chrono::seconds(30));
    }
    return 0;
}
