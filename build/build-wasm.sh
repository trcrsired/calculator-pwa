#!/bin/sh
# Build source/calculator.wasm from the C++26 programmer engine.
#
# pwa-code conventions: wasm32-wasip1-noeh-nomtg config, alloc/out/error ABI,
# no exceptions/RTTI.  Floating point parsing and printing come from the
# separately compiled fast_io.floating module (Schubfach shortest round-trip),
# so the wasm is linked against fast_io_floating.cppm's object.  #embed resolves
# da_cache.bin relative to the module source, hence the local copy in build/.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CXX=${CXX:-clang++}
FAST_IO_ROOT=${FAST_IO_ROOT:-/home/cqwrteur/libraries/fast_io}

CONFIG=${PWA_CALC_WASM_CONFIG:-}
if [ -z "$CONFIG" ]; then
    for candidate in \
        "$HOME/cfgs/wasm32-wasip1-noeh-nomtg.cfg" \
        "$HOME/cfgs/wasm32-wasip1-noeh.cfg" \
        "$HOME/cfgs/wasm32-wasip1-nomtg.cfg"
    do
        if [ -f "$candidate" ]; then
            CONFIG=$candidate
            break
        fi
    done
fi

if [ -z "$CONFIG" ] || [ ! -f "$CONFIG" ]; then
    echo "error: no wasm32-wasip1 config found" >&2
    echo "set PWA_CALC_WASM_CONFIG=/path/to/config.cfg" >&2
    exit 1
fi

if [ ! -f "$FAST_IO_ROOT/include/fast_io.h" ]; then
    echo "error: fast_io not found at $FAST_IO_ROOT" >&2
    echo "set FAST_IO_ROOT=/path/to/fast_io" >&2
    exit 1
fi

EXPORTS="
-Wl,--export=__wasm_call_ctors
-Wl,--export=pwa_calc_version
-Wl,--export=pwa_calc_alloc
-Wl,--export=pwa_calc_free
-Wl,--export=pwa_calc_out_ptr
-Wl,--export=pwa_calc_out_len
-Wl,--export=pwa_calc_error_pending
-Wl,--export=pwa_calc_error_code
-Wl,--export=pwa_calc_error_ptr
-Wl,--export=pwa_calc_error_len
-Wl,--export=pwa_calc_error_clear
-Wl,--export=pwa_calc_float_parse
-Wl,--export=pwa_calc_float_format
-Wl,--export=pwa_calc_convert
-Wl,--export=pwa_calc_unary
-Wl,--export=pwa_calc_binary
-Wl,--export=pwa_calc_shift
-Wl,--export=pwa_calc_bit_flip
-Wl,--export=pwa_calc_parts
-Wl,--export=pwa_calc_rotate_carry
"

MODULE_DIR="$ROOT/build/module"
mkdir -p "$MODULE_DIR" "$ROOT/source"
cp -f "$FAST_IO_ROOT/share/fast_io/fast_io_floating.cppm" "$MODULE_DIR/"
cp -f "$FAST_IO_ROOT/share/fast_io/scripts/da_cache.bin" "$MODULE_DIR/"

COMMON="--config=$CONFIG -fherbceptions -O3 -flto=thin -fno-exceptions -fno-rtti \
-fno-unwind-tables -fno-asynchronous-unwind-tables -fno-ident \
-I$FAST_IO_ROOT/include"

# The module interface compiles to a normal object; its functions have
# ordinary external linkage so the engine can call them after linking.
# shellcheck disable=SC2086
"$CXX" $COMMON -c "$MODULE_DIR/fast_io_floating.cppm" -o "$MODULE_DIR/fast_io_floating.o"

# shellcheck disable=SC2086
"$CXX" $COMMON -lherbceptions -s \
    -nostartfiles -Wl,--no-entry \
    $EXPORTS \
    -o "$ROOT/source/calculator.wasm" \
    "$ROOT/cpp/wasm/engine.cpp" "$MODULE_DIR/fast_io_floating.o"

ls -l "$ROOT/source/calculator.wasm"
