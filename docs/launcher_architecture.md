# Launcher Architecture (Phase 5.5)

## Overview

The Aethermoor Launcher is a native Windows desktop application built with **Tauri 2.x**.
It is the primary distribution and update mechanism: players download it once, then it
handles all future game and asset updates automatically.

## Technology

| Factor | Tauri 2.x (chosen) | Electron (original spec) |
|---|---|---|
| Binary size | ~5 MB | ~150 MB |
| Chromium bundled | No — system WebView2 | Yes |
| Backend language | Rust | Node.js |
| Win 10/11 prerequisite | WebView2 pre-installed | None |
| Security model | Explicit `invoke` allowlist | Broad renderer access |

Electron was specified in earlier phases but never implemented. Tauri was chosen during
the Phase 5.5 audit because the game is pure HTML/JS and renders identically in WebView2.

## File layout

```
launcher/
├── src/                      ← HTML/JS frontend (WebView2)
│   ├── index.html            ← Login, main, and settings screens
│   ├── styles.css            ← Dark game-themed CSS
│   ├── launcher.js           ← State machine + API calls
│   ├── updater.js            ← Incremental asset sync
│   └── settings.js           ← tauri-plugin-store wrapper
└── src-tauri/
    ├── Cargo.toml            ← Rust deps: tauri 2, sha2, reqwest, tokio
    ├── build.rs
    ├── tauri.conf.json       ← App config, window, bundle, CSP
    ├── capabilities/
    │   └── default.json      ← Permission allowlist
    └── src/
        └── main.rs           ← 10 Tauri commands
```

## Tauri commands

| Command | Description |
|---|---|
| `get_asset_cache_dir` | `%AppData%\Aethermoor\assets` (created if absent) |
| `file_checksum` | SHA-256 hex of a local file |
| `verify_file_checksum` | True if file matches expected SHA-256 |
| `download_file` | HTTP GET → local path, returns bytes written |
| `verify_installation` | Bulk manifest check → `{missing, corrupt, ok_count}` |
| `asset_local_path` | Resolve relative path to absolute cache path |
| `asset_is_cached` | File exists AND checksum matches |
| `clear_asset_cache` | Delete + recreate cache dir (repair) |
| `get_launcher_version` | Read version from `tauri.conf.json` |
| `open_game_window` | Open `{serverUrl}/game#launcher_token={jwt}` |

## State machine

```
LOGIN ──(auth ok)──► CHECKING ──(all current)──► READY ──(Play)──► PLAYING
                         │
                    (changes found)
                         │
                      UPDATING ──(done)──► READY
```

## Build artifacts

After `npm run tauri build`:

- `src-tauri/target/release/bundle/nsis/AethermoorLauncher_*.exe` — NSIS installer
- `src-tauri/target/release/bundle/msi/AethermoorLauncher_*.msi` — MSI installer

See [installer_architecture.md](installer_architecture.md) for installer details.
See [client_security.md](client_security.md) for the JWT handoff mechanism.
