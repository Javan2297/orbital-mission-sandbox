#include <iostream>
#include <cmath>
#include <algorithm>

struct PowerBus {
    double thrust, superposition, manifold;
    int dims;
};

PowerBus route_power(double total, double shear, double uncert, double tension, double gain) {
    double dt = std::pow(std::max(0.05, shear), gain);
    double ds = std::pow(std::max(0.05, uncert), gain);
    double dm = std::pow(std::max(0.05, tension), gain);
    double sum = dt + ds + dm;
    int dims = std::clamp(10 + (int)std::round(30.0 * (ds / sum)), 10, 40);
    return {total * (dt / sum), total * (ds / sum), total * (dm / sum), dims};
}

int main() {
    double gm = 398600.0, r = 6771.0;
    double v_orb = std::sqrt(gm / r);
    PowerBus bus = route_power(100.0, 0.8, 0.6, 0.3, 1.15);
    std::cout << "Brain online | v_orb: " << v_orb << " km/s | Lookahead: " << bus.dims
              << "D | Thrust: " << bus.thrust << " | Superpos: " << bus.superposition << "\n";
    return 0;
}
