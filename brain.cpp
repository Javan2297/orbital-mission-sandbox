#include <iostream>
#include <cmath>

int main() {
    double gm = 398600.0, r = 6771.0;
    double v_orb = std::sqrt(gm / r);
    std::cout << "Brain online. Target orbital velocity: " << v_orb << " km/s\n";
    return 0;
}
