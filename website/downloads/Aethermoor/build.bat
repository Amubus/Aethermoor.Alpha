@echo off
REM Aethermoor Build Script for Windows
REM =====================================
REM This script compiles the Aethermoor launcher into a standalone .exe
REM
REM Requirements:
REM   1. Python 3.8+ installed (download from https://python.org)
REM   2. PyInstaller: pip install pyinstaller
REM
REM Usage:
REM   1. Open Command Prompt in this folder
REM   2. Run: build.bat
REM
REM Output:
REM   dist\Aethermoor.exe - Standalone executable

echo ========================================
echo   Aethermoor Build Script v1.0
echo ========================================
echo.

REM Check for Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed!
    echo.
    echo Please install Python 3.8 or higher:
    echo   1. Go to https://python.org/downloads
    echo   2. Download Python 3.11 or newer
    echo   3. Run the installer
    echo   4. IMPORTANT: Check "Add Python to PATH"
    echo   5. Click "Install Now"
    echo.
    echo After installation, run this script again.
    pause
    exit /b 1
)

echo [OK] Python found:
python --version
echo.

REM Check for pip
python -m pip --version >nul 2>&1
if errorlevel 1 (
    echo [WARNING] pip not found, attempting to install...
    python -m ensurepip --default-pip
)

REM Install PyInstaller if not present
echo [1/3] Checking PyInstaller...
python -c "import PyInstaller" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing PyInstaller...
    python -m pip install pyinstaller --quiet
    if errorlevel 1 (
        echo [ERROR] Failed to install PyInstaller!
        echo Try running: python -m pip install pyinstaller
        pause
        exit /b 1
    )
)
echo [OK] PyInstaller installed
echo.

REM Create dist folder
echo [2/3] Preparing build environment...
if not exist "dist" mkdir dist
if not exist "Output" mkdir Output
echo [OK] Build folders ready
echo.

REM Build the executable
echo [3/3] Building Aethermoor.exe...
echo.

REM Detect architecture
if "%PROCESSOR_ARCHITECTURE%"=="AMD64" (
    echo Building for 64-bit Windows...
) else (
    echo Building for 32-bit Windows...
)

REM Compile with PyInstaller
pyinstaller --onefile ^
    --console ^
    --name=Aethermoor ^
    --version=version.txt ^
    --file-version=version.txt ^
    --product-name="Aethermoor" ^
    --product-version=0.1.0 ^
    --company-name="Aethermoor" ^
    --file-description="Aethermoor Game Client" ^
    --legal-copyright="Copyright 2024 Aethermoor" ^
    --trademark="Aethermoor" ^
    aethermoor_simple.py

if errorlevel 1 (
    echo.
    echo [ERROR] Build failed!
    echo.
    echo Common issues:
    echo   - Make sure aethermoor_simple.py exists
    echo   - Try running: python -m PyInstaller aethermoor_simple.py
    echo.
    pause
    exit /b 1
)

REM Move exe to dist if it's elsewhere
if exist "Aethermoor.exe" (
    move /Y "Aethermoor.exe" "dist\Aethermoor.exe" >nul
)

REM Cleanup
if exist "build" rmdir /S /Q build
if exist "Aethermoor.spec" del "Aethermoor.spec"
for /d %%i in (Aethermoor*) do rmdir /S /Q "%%i"

echo.
echo ========================================
echo   BUILD SUCCESSFUL!
echo ========================================
echo.
echo Output file: dist\Aethermoor.exe
echo Size:        (check in Windows Explorer)
echo.
echo Next steps:
echo   1. Test the .exe by double-clicking it
echo   2. To create an installer, download Inno Setup from:
echo      https://jrsoftware.org/isinfo.php
echo   3. Run: iscc aethermoor-installer.iss
echo.
pause
