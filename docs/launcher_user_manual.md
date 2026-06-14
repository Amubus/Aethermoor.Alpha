# Launcher User Manual

## First-time setup

1. Download `AethermoorLauncher_x.x.x_x64-setup.exe` from the official website.
2. Run the installer. Choose an install directory (default: `C:\Program Files\Aethermoor`).
3. Click **Install**. WebView2 is downloaded automatically if not already installed.
4. Launch **Aethermoor** from the desktop shortcut or Start Menu.

## Logging in

- Enter your username and password on the login screen.
- Tick **Remember me** to stay logged in across restarts.
- Click **Login**. The server status indicator below the form shows whether the game server is reachable before you attempt login.

## Main screen

After login you will see:

- **News panel (left)** — latest announcements, patch notes, and events from the development team.
- **Version info (right)** — your installed version and the latest available version.
- **Progress bar** — appears automatically while assets are being verified or downloaded.
- **Play Aethermoor** — launches the game. Disabled until all checks pass.

## Updates

When a new version is available:

- The button changes to **Update & Play**.
- Click it. The launcher downloads the new installer, verifies its checksum, and runs it.
- After the installer completes, re-launch the launcher.
- Asset updates (new or changed art/content files) happen automatically in the background each time you open the launcher — only changed files are downloaded.

## Repair

If the game appears broken or assets look wrong:

1. Click the small **Repair** button next to Play.
2. Confirm when prompted.
3. The launcher re-downloads all assets from the server and verifies every file.

## Settings

Click **Settings** (bottom-left of the launch panel, or from the login screen footer):

| Setting | Description |
|---|---|
| Server URL | Leave as `https://aethermoor.tech` unless you are connecting to a private server. |
| Telemetry | Opt-in anonymous crash reporting. No personal data collected. |
| Asset Cache | Shows the local cache folder path. Use **Clear Cache** to force a full re-download. |

## Playing the game

When you click Play, a new window opens containing the full game. The launcher stays open in the background — closing it will not affect your game session. To exit completely, close both windows.

## Troubleshooting

| Symptom | Solution |
|---|---|
| "Cannot reach server" on login screen | Check your internet connection. Server may be briefly offline for maintenance. |
| Login fails with valid credentials | Ensure Caps Lock is off. Account must exist on the server (`/register`). |
| Progress bar stuck | Click **Repair** to force re-download all assets. |
| Game window blank | Your WebView2 may be out of date. Run Windows Update or reinstall the launcher. |
| Installer checksum mismatch | Delete the download cache and try again. If it persists, contact support. |
