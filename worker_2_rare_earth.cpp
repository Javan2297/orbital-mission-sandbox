// ROLE: THE PHYSICIST — Challenges ideas using first principles and physical constraints.
#include <algorithm>
#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <string>

struct PowerBus {
    double thrust, superposition, manifold;
    int dims;
};

PowerBus route_power(double total, double shear, double uncert, double tension, double gain) {
    double dt = std::pow(std::max(0.05, shear), gain);
    double ds = std::pow(std::max(0.05, uncert), gain);
    double dm = std::pow(std::max(0.05, tension), gain);
    double sum = dt + ds + dm;
    int dims = std::clamp(10 + static_cast<int>(std::round(30.0 * (ds / sum))), 10, 40);
    return {total * (dt / sum), total * (ds / sum), total * (dm / sum), dims};
}

struct MissionResult {
    bool orbit_locked;
    double fuel_margin;
    int peak_dims;
};

MissionResult run_orbital_brain(double gm, double alt_km, double gain, double shear_mod, double tension_mod) {
    constexpr double r0 = 6371.0, m0 = 1000.0, mf = 220.0, ve = 3400.0, dt = 0.5;
    double target_r = r0 + alt_km;
    double v_orb = std::sqrt(gm / target_r);
    double x = 0.0, y = r0, vx = 0.0, vy = 0.0, mass = m0;
    int peak_dims = 10;

    for (int step = 0; step < 20000; ++step) {
        double r = std::hypot(x, y);
        if (r < r0 * 0.999) break;

        double rx = x / r, ry = y / r;
        double tx = ry, ty = -rx;
        double prog = std::clamp((r - r0) / (target_r - r0), 0.0, 1.0);
        double v_tan = vx * tx + vy * ty;
        double v_rad = vx * rx + vy * ry;

        PowerBus bus = route_power(
            100.0,
            (1.0 - prog) * 1.4 + shear_mod,
            std::abs(v_orb - v_tan) / v_orb,
            ((prog > 0.8) ? std::abs(v_rad) * 2.0 : 0.2) + tension_mod,
            gain
        );
        peak_dims = std::max(peak_dims, bus.dims);

        double thrust = bus.thrust * 0.85 * (1.0 + (bus.dims - 10) * 0.015);
        double ax_t = 0.0, ay_t = 0.0;

        if (mass > mf && (prog < 1.0 || v_tan < v_orb * 0.998)) {
            double pitch = prog * 1.57079632679;
            double a_t = thrust / mass;
            ax_t = a_t * (std::cos(pitch) * rx + std::sin(pitch) * tx);
            ay_t = a_t * (std::cos(pitch) * ry + std::sin(pitch) * ty);
            mass = std::max(mf, mass - (thrust / ve) * dt);
        }

        double g_mag = gm / (r * r);
        vx += (ax_t - g_mag * rx) * dt;
        vy += (ay_t - g_mag * ry) * dt;
        x += vx * dt;
        y += vy * dt;

        double v_sq = vx * vx + vy * vy;
        double energy = 0.5 * v_sq - (gm / r);
        double h = x * vy - y * vx;
        double e_sq = 1.0 + (2.0 * energy * h * h) / (gm * gm);
        double ecc = (e_sq > 0.0) ? std::sqrt(e_sq) : 0.0;

        if (r >= target_r * 0.985 && ecc < 0.02 && std::abs(v_rad) < 0.15) {
            return {true, mass / mf, peak_dims};
        }
    }
    return {false, mass / mf, peak_dims};
}

struct FeedstockNode {
    std::string material;
    double throughput_scale;
    double purity_tension; // M-theory manifold constraint (separation & DFARS purity)
};

// Worker 2: Rare Earth Midstream & Quantum Raw Materials Engine
int main() {
    std::array<FeedstockNode, 4> nodes = {{
        {"Dy_Tb_OXIDE_SEPARATION", 1.0, 0.42},
        {"MREC_TOLLING_MIDSTREAM", 1.0, 0.35},
        {"NIOBIUM_SILICON_28",     1.0, 0.38},
        {"YTTERBIUM_171_HELIUM_3", 1.0, 0.45}
    }};

    double gm = 398600.0, verified_alt = 400.0, gain = 1.20;
    std::cout << "=== Worker 2: Rare Earth & Quantum Feedstock Engine Online ===\n";

    for (int cycle = 1; cycle <= 12; ++cycle) {
        FeedstockNode& active = nodes[(cycle - 1) % nodes.size()];
        double probe_alt = verified_alt * 1.04;

        // S-duality inversion when purity/separation tension is high
        double effective_gain = (active.purity_tension > 0.38)
            ? std::min(2.65, gain * 1.12)
            : gain;

        MissionResult res = run_orbital_brain(
            gm,
            probe_alt,
            effective_gain,
            0.15 * active.purity_tension,
            active.purity_tension
        );

        if (res.orbit_locked) {
            verified_alt = probe_alt;
            active.throughput_scale *= 1.22;
        }

        std::cout << "[RARE EARTH " << std::setw(2) << cycle << "] "
                  << std::left << std::setw(23) << active.material << std::right
                  << " | " << (res.orbit_locked ? "SUPPLY LOCKED" : "RE-ROUTING   ")
                  << " | Alt: " << std::fixed << std::setprecision(1) << verified_alt << "km"
                  << " | Scale: " << std::setprecision(2) << active.throughput_scale << "x"
                  << " | Superposition: " << res.peak_dims << "D"
                  << " | Fuel: " << res.fuel_margin << "x\n";
    }
    return 0;
}
