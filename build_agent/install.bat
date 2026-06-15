@echo off
setlocal

echo ============================================================
echo  Aethermoor Build Agent — Windows Setup
echo ============================================================

:: Check Python 3.8+
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python 3.8+ not found. Install from https://python.org
    pause & exit /b 1
)

:: Install dependencies
echo.
echo Installing Python dependencies...
python -m pip install -r "%~dp0requirements.txt" --quiet
if errorlevel 1 (
    echo ERROR: pip install failed.
    pause & exit /b 1
)

:: Check Rust/Cargo
cargo --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo WARNING: Rust/Cargo not found. Needed to compile the Tauri launcher.
    echo   Install from: https://rustup.rs
    echo   After install, run: rustup target add x86_64-pc-windows-msvc
)

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo WARNING: Node.js not found. Needed to build the frontend.
    echo   Install from: https://nodejs.org (LTS recommended)
)

:: Prompt for configuration
echo.
echo ============================================================
echo  Configuration
echo ============================================================
echo.
echo You need an Agent API key from:
echo   Admin Panel ^> Releases ^> Build Management ^> Agents ^> Register
echo.
set /p AGENT_KEY="Enter Agent API Key (bak_...): "
set /p SERVER_URL="Enter Server URL (default: https://aethermoor.tech): "
if "%SERVER_URL%"=="" set SERVER_URL=https://aethermoor.tech

:: Write .env file
echo AM_AGENT_KEY=%AGENT_KEY% > "%~dp0.env"
echo AM_SERVER_URL=%SERVER_URL% >> "%~dp0.env"
echo AM_AGENT_NAME=Windows Build Agent >> "%~dp0.env"
echo AM_PROJECT_ROOT=%~dp0.. >> "%~dp0.env"

echo.
echo Configuration saved to build_agent\.env
echo.

:: Verify connectivity
echo Testing connection...
set AM_AGENT_KEY=%AGENT_KEY%
set AM_SERVER_URL=%SERVER_URL%
python "%~dp0agent.py" --verify
if errorlevel 1 (
    echo.
    echo Connection failed. Check your API key and server URL.
    pause & exit /b 1
)

echo.
echo ============================================================
echo  Setup complete!
echo ============================================================
echo.
echo To run the build agent:
echo   python agent.py --daemon      (run continuously)
echo   python agent.py --once        (process one job and exit)
echo   python agent.py --verify      (test connection only)
echo.
echo The agent polls for build jobs every 60 seconds.
echo Leave it running while submitting builds from the admin panel.
echo.
pause
