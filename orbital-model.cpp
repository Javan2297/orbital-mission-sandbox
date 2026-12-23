// Cloud ABI for the existing simulators. No shell, networking, storage or launcher.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <random>
#include <string>
#include <thread>
#define main source_cli_main
namespace architect {
#include "brain.cpp"
}
namespace operator_model {
#include "worker_1_llm.cpp"
}
namespace physicist {
#include "worker_2_rare_earth.cpp"
}
namespace accelerator {
#include "worker_3_trading.cpp"
}
namespace feeder {
#include "feeder.cpp"
}
#undef main

struct Output { double fuel, ecc; int32_t dims, locked; };
static_assert(sizeof(Output) == 24);
static Output result{};
static double packets[25];
static char input[400];
extern "C" const Output* orbital_sim(int role, double altitude, double gain,
                                     double shear, double tension) {
    constexpr double gm = 398600.0;
    if (role == 0) {
        const auto r = architect::run_orbital_brain(gm, altitude, gain);
        result = {r.fuel_margin,r.eccentricity,r.peak_dims,r.orbit_locked};
    } else if (role == 1) {
        const auto r = operator_model::run_orbital_brain(gm, altitude, gain,shear,tension);
        result = {r.fuel_margin,-1,r.peak_dims,r.orbit_locked};
    } else if (role == 2) {
        const auto r = physicist::run_orbital_brain(gm, altitude, gain,shear,tension);
        result = {r.fuel_margin,-1,r.peak_dims,r.orbit_locked};
    } else {
        const auto r = accelerator::run_orbital_brain(gm, altitude, gain,shear,tension);
        result = {r.fuel_margin,-1,r.peak_dims,r.orbit_locked};
    }
    return &result;
}
extern "C" double orbital_explore(int cycle) {
    std::mt19937_64 rng(77);
    std::uniform_real_distribution<double> jump(0.80, 1.35);
    double value = 0;
    for (int i=0; i<=cycle; ++i) value = jump(rng);
    return value;
}
extern "C" char* orbital_input() { return input; }
extern "C" const double* orbital_feeder(int size) {
    feeder::ActionWaterfallFeeder<8> ring;
    std::mt19937_64 rng(2026);
    auto anchor = ring.ingest_terminal(1, std::string(input, input + size));
    for(int i=0; i<5; ++i) {
        auto p = i == 0 ? anchor : ring.turn_into_action(i + 1, anchor, i - 1, rng);
        packets[5*i] = static_cast<double>(p.step);
        packets[5*i+1] = p.worker_target;
        packets[5*i+2] = p.gravity_shear;
        packets[5*i+3] = p.path_uncertainty;
        packets[5*i+4] = p.constraint_tension;
    }
    return packets;
}
