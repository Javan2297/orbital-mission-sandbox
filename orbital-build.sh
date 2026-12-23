#!/bin/sh
set -eu
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to your WASI SDK installation (tested with 35.0)}"
cd -- "$(dirname -- "$0")"
"$WASI_SDK_PATH/bin/clang++" -std=c++17 -O2 -ffunction-sections -fdata-sections -fno-exceptions -nostartfiles -Wl,--no-entry -Wl,--gc-sections -Wl,--export=orbital_sim -Wl,--export=orbital_explore -Wl,--export=orbital_input -Wl,--export=orbital_feeder -Wl,--strip-all orbital-model.cpp -o orbital-model.wasm
