@echo off
REM Aethermoor - Direct Play Launcher
REM ==================================
REM Double-click this file to launch the game!
REM
REM This launcher will open the game in your default browser.
REM No installation or compilation required.

REM Configuration - Change this URL if you're using a different server
set SERVER_URL=https://aethermoor.tech

REM Launch the game
echo Aethermoor Game Client
echo ====================
echo.
echo Launching game...
echo Server: %SERVER_URL%
echo.
timeout /t 2 /nobreak >nul
start "" "%SERVER_URL%/game"
