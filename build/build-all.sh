#!/bin/sh
# Build the complete PWA: C++26 wasm engine + static docs/ output.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
"$ROOT/build/build-wasm.sh"
node "$ROOT/build/build-web.mjs"
