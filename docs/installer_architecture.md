# Installer Architecture (Phase 5.5)

## Overview

The Aethermoor installer is generated automatically by the Tauri build toolchain using
**NSIS** (Nullsoft Scriptable Install System). No custom installer script is required —
`tauri.conf.json` configures all NSIS options.

## Build pipeline

```
npm run tauri build
        │
        ├── Cargo build (Rust) → AethermoorLauncher.exe (~5 MB)
        │
        └── Tauri bundler
                ├── NSIS  → AethermoorLauncher_x.x.x_x64-setup.exe
                └── MSI   → AethermoorLauncher_x.x.x_x64_en-US.msi
```

## NSIS configuration (`tauri.conf.json`)

```json
"nsis": {
  "displayLanguageSelector": false,
  "languages": ["English"],
  "installMode": "perMachine",
  "oneClick": false,
  "allowToChangeInstallationDirectory": true,
  "createDesktopShortcut": true,
  "createStartMenuShortcut": true,
  "shortcutName": "Aethermoor"
}
```

## WebView2 bootstrapper

`webviewInstallMode: downloadBootstrapper` means:

- Win 10 (Oct 2020+) and Win 11: WebView2 is already present — installer skips download.
- Older Win 10: Installer silently downloads and installs the WebView2 runtime (~2 MB).
- The game launcher itself is ~5 MB; total first-install download is ≤ 7 MB.

## Install locations

| Item | Default path |
|---|---|
| Launcher EXE | `%ProgramFiles%\Aethermoor\AethermoorLauncher.exe` |
| Desktop shortcut | `%UserProfile%\Desktop\Aethermoor.lnk` |
| Start Menu shortcut | `%AppData%\Microsoft\Windows\Start Menu\Programs\Aethermoor\Aethermoor.lnk` |
| Asset cache | `%AppData%\Aethermoor\assets\` (created at first launch) |
| Settings store | `%AppData%\Aethermoor\launcher-settings.json` |

## Installer distribution

The `.exe` installer is uploaded to the server at the path configured in
`launcher_releases.download_url` (admin dashboard). Players download it from the
game website. Afrihost serves it as a static file — no special server configuration needed.

See [distribution_architecture.md](distribution_architecture.md) for file hosting setup.
See [release_management.md](release_management.md) for how admins publish new installers.

## Uninstall

The NSIS installer registers a standard Windows uninstaller:
- **Control Panel → Programs → Aethermoor → Uninstall**
- The asset cache (`%AppData%\Aethermoor\`) is not removed on uninstall to preserve
  downloaded assets if the player reinstalls later.
