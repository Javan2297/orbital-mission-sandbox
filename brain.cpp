// ROLE: THE ARCHITECT — Sets ambitious technical objectives and demands rapid execution.
#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>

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
    double eccentricity;
    int peak_dims;
};

MissionResult run_orbital_brain(double gm, double alt_km, double gain) {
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
            (1.0 - prog) * 1.4,
            std::abs(v_orb - v_tan) / v_orb,
            (prog > 0.8) ? std::abs(v_rad) * 2.0 : 0.2,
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
            return {true, mass / mf, ecc, peak_dims};
        }
    }
    return {false, mass / mf, 1.0, peak_dims};
}

int main() {
    double gm = 398600.0, alt = 400.0, gain = 1.15;
    for (int cycle = 1; cycle <= 5; ++cycle) {
        MissionResult res = run_orbital_brain(gm, alt, gain);
        std::cout << "Cycle " << cycle << " | " << (res.orbit_locked ? "ORBIT LOCKED" : "FAILED")
                  << " | Alt: " << std::fixed << std::setprecision(1) << alt << "km"
                  << " | Peak Lookahead: " << res.peak_dims << "D"
                  << " | Fuel Margin: " << std::setprecision(2) << res.fuel_margin << "x\n";
        if (res.orbit_locked) {
            alt *= 1.04;
            gain = std::min(2.5, gain * 1.02);
        }
    }
    return 0;
}
