# Installer User Manual

## System requirements

| Requirement | Minimum |
|---|---|
| OS | Windows 10 (any version) or Windows 11 |
| Architecture | 64-bit |
| Storage | 50 MB (launcher + assets grow over time) |
| Internet | Required for login and asset sync |

## Installing

1. Download `AethermoorLauncher_x.x.x_x64-setup.exe` from the official website.
2. Double-click the installer.
3. If Windows SmartScreen appears, click **More info → Run anyway** (the executable is not yet code-signed with a paid certificate).
4. Choose your install directory. The default (`C:\Program Files\Aethermoor`) is recommended.
5. Click **Install**.
6. If WebView2 is not already installed, a brief download (~2 MB) happens automatically.
7. Click **Finish**. The launcher opens automatically.

## Updating the launcher

When a new launcher version is released:

1. Open the launcher. It detects the update automatically.
2. Click **Update & Play** (or **Update** if you want to update before playing).
3. The launcher downloads the new installer, verifies its integrity, and runs it.
4. The installer closes the old launcher and installs the new one in-place.
5. Open the new launcher from the desktop shortcut.

## Uninstalling

1. Open **Control Panel → Programs and Features** (or Settings → Apps).
2. Find **Aethermoor** in the list.
3. Click **Uninstall** and follow the prompts.

Note: The asset cache folder (`%AppData%\Aethermoor\`) is not removed. Delete it
manually if you want to free the disk space.

## Silent install (IT / shared machines)

```
AethermoorLauncher_x.x.x_x64-setup.exe /S
```

NSIS supports the `/S` flag for silent unattended installation. The default install
directory is used. Shortcuts are still created.

## Troubleshooting

| Issue | Solution |
|---|---|
| "Windows protected your PC" (SmartScreen) | Click More info → Run anyway. This appears because the EXE is unsigned. |
| "This app can't run on your PC" | You are on a 32-bit OS. The launcher requires 64-bit Windows. |
| WebView2 download fails | Ensure you have internet access during install, or install WebView2 manually from microsoft.com. |
| Launcher opens but shows blank window | WebView2 failed to initialize. Reinstall WebView2 from microsoft.com/en-us/edge/webview2. |
