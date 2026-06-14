@echo off
setlocal

echo ============================================================
echo  Aethermoor Launcher - Windows Build
echo ============================================================

:: Check Node
where node >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found. Install from https://nodejs.org
    exit /b 1
)

:: Check Rust / Cargo
where cargo >nul 2>&1
if errorlevel 1 (
    echo ERROR: Rust not found. Install from https://rustup.rs
    exit /b 1
)

:: Install JS dependencies if needed
if not exist node_modules (
    echo Installing npm dependencies...
    call npm install
    if errorlevel 1 ( echo npm install failed & exit /b 1 )
)

:: Build
echo.
echo Building release...
call npm run tauri build
if errorlevel 1 (
    echo Build failed.
    exit /b 1
)

echo.
echo ============================================================
echo  Build complete.
echo  Installer: src-tauri\target\release\bundle\nsis\
echo ============================================================
endlocal
