#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " Aethermoor Launcher - Linux Build"
echo "============================================================"

# Check Node
if ! command -v node &>/dev/null; then
    echo "ERROR: Node.js not found. Install from https://nodejs.org"
    exit 1
fi

# Check Cargo
if ! command -v cargo &>/dev/null; then
    echo "ERROR: Rust not found. Install from https://rustup.rs"
    exit 1
fi

# Install JS dependencies if needed
if [ ! -d node_modules ]; then
    echo "Installing npm dependencies..."
    npm install
fi

# Build
echo ""
echo "Building release..."
npm run tauri build

echo ""
echo "============================================================"
echo " Build complete."
echo " AppImage: src-tauri/target/release/bundle/appimage/"
echo " deb:      src-tauri/target/release/bundle/deb/"
echo "============================================================"
