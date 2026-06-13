#!/bin/bash
# Aethermoor Build Script for Linux
# ===================================
# This script compiles the Aethermoor launcher
#
# Requirements:
#   1. Python 3.8+ installed
#   2. PyInstaller: pip install pyinstaller
#
# Usage:
#   1. Open Terminal in this folder
#   2. Run: chmod +x build.sh && ./build.sh

echo "========================================"
echo "  Aethermoor Build Script"
echo "========================================"
echo ""

# Check for Python
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python 3 is not installed!"
    echo "Please install Python 3.8+ from your package manager"
    exit 1
fi

echo "[1/3] Checking PyInstaller..."
if ! python3 -c "import PyInstaller" &> /dev/null; then
    echo "[INFO] Installing PyInstaller..."
    pip3 install pyinstaller
fi

echo "[2/3] Building executable..."
python3 -m PyInstaller --onefile --name=Aethermoor --add-data "config.json:." aethermoor_simple.py

if [ $? -ne 0 ]; then
    echo ""
    echo "ERROR: Build failed!"
    exit 1
fi

echo "[3/3] Build complete!"
echo ""
echo "========================================"
echo "  Build Successful!"
echo "========================================"
echo ""
echo "Output: dist/Aethermoor"
echo ""
