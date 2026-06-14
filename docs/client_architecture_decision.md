# Client Architecture Decision

**Date**: 2026-06-14
**Decision**: Tauri 2.x replaces Electron (which was never implemented)
**Status**: Final

---

## Decision Summary

| System | Decision | Rationale |
|--------|----------|-----------|
| Desktop framework | **Tauri 2.x** | Not Electron. See comparison below. |
| Python launcher | **Replaced** | Source never existed; Tauri supersedes it |
| MonoGame client | **Not applicable** | Wrong backend (targets C# microservices, not PHP API) |
| Browser client | **Reused** | Embedded directly in Tauri webview |
| Client Publishing API | **Reused** | Phase 3 — complete |
| Asset Manifest | **Reused** | Phase 5 — complete |
| PHP Installer | **Reused** | Verified working, no changes |

---

## Electron vs Tauri Comparison

| Criterion | Electron | Tauri 2.x | Winner |
|-----------|----------|-----------|--------|
| Binary size | ~150 MB (bundled Chromium) | ~5 MB (system WebView2) | Tauri |
| Memory usage | 300–500 MB | 50–100 MB | Tauri |
| Startup time | 3–6 seconds | <1 second | Tauri |
| Language | Node.js (JS/TS) | Rust + JS frontend | Tauri |
| WebView engine | Chromium (bundled) | WebView2 (Win10/11 system) | Tauri |
| Security model | Worse (Node in renderer) | Better (context isolation) | Tauri |
| Installer output | NSIS/DMG via electron-builder | NSIS via tauri-bundler | Equal |
| Auto-updater | electron-updater | tauri-plugin-updater | Equal |
| Windows 10/11 compat | Yes (bundled) | Yes (WebView2 preinstalled) | Equal |
| Build complexity | npm install | npm install + Rust toolchain | Electron |
| Community/maturity | Very mature (2013) | Mature (2022, v2 2024) | Electron |
| PHP/REST backend compat | Full | Full | Equal |
| Previous implementation | Never implemented | Never implemented | Equal |

**WebView2 note**: WebView2 is pre-installed on all Windows 10 (version 1803+) and Windows 11 systems as of 2021. If missing, Tauri automatically redirects the installer to download it (WebView2 Evergreen Bootstrapper).

---

## Why Tauri Over Electron

### 1. Binary Size
Tauri: 5 MB installer. Electron: 150+ MB installer. For a game launcher that is itself not the game, a 5 MB download is vastly better player experience than 150 MB just to start the launcher.

### 2. No Bundled Chromium
Electron ships its own Chromium. Every update to Chromium requires a new installer download. Tauri uses WebView2, which is updated by Windows Update — the launcher binary stays small across updates.

### 3. The Game Is Already HTML/JS
The game client (`frontend/play.html`) is pure HTML/JavaScript. Embedding it in Tauri's WebView2 webview is identical in user experience to Electron. No rendering differences affect gameplay.

### 4. Security
Tauri's Rust backend cannot be inspected or modified by JavaScript running in the webview (unlike Electron's Node.js in renderer process). This is important for:
- Preventing JS injection attacks from compromised game servers
- Protecting local asset cache and auth token storage
- Anti-cheat compatibility

### 5. The Previous Electron Spec Was Never Implemented
There is no Electron code to migrate. Starting fresh with Tauri has zero migration cost.

---

## What Was Reused

| Component | How Reused |
|-----------|-----------|
| `frontend/play.html` (+ all frontend JS) | Loaded directly in Tauri WebviewWindow |
| `ClientPublishingController` + `ClientPublishingService` | Unchanged — version management backend |
| `AssetManifestService` | Unchanged — manifest generation and public endpoint |
| `GET /api/publishing/latest` | Launcher reads this for version check |
| `GET /api/assets/manifest` | Launcher reads this for asset sync |
| `POST /api/auth/login` | Launcher login (same endpoint as browser) |
| `setup/install.php` | Server installer — unchanged |

---

## What Was Refactored

| Component | Change |
|-----------|--------|
| `backend_php/routes.php` | Added `/api/launcher/*` public routes |
| `website/download.html` | Updated to link to Tauri installer |

---

## What Was Replaced

| Component | Replacement | Justification |
|-----------|-------------|---------------|
| `website/downloads/Aethermoor/Play-Aethermoor.bat` | Tauri launcher | Batch file is not a real launcher (no UI, no updates, no asset sync) |
| Phase 3 Electron spec (docs only) | Tauri spec | Electron never implemented; Tauri is the correct modern choice |
| Python PyInstaller build pipeline | Tauri build system (`tauri build`) | Python source never existed; Tauri build is more capable |

---

## Architecture Overview

```
Player Machine                     Aethermoor Server (Afrihost Shared Hosting)
─────────────────────────────      ──────────────────────────────────────────
launcher/                          backend_php/
  src-tauri/main.rs (Rust)  ──────→ POST /api/auth/login
  src/launcher.js (JS)      ──────→ GET  /api/launcher/status
                            ──────→ GET  /api/launcher/news
                            ──────→ GET  /api/launcher/manifest
                            ──────→ GET  /api/assets/manifest (checksums)
                            ──────→ GET  /api/publishing/latest

Asset Cache                        Static file hosting
  %AppData%\Aethermoor\assets\ ←── GET /world_data/assets/{type}/{key}.png

Game WebView                       
  frontend/play.html        ──────→ All /api/* game endpoints
  (embedded in Tauri)       ←────── JWT token from launcher login
```

---

## Tauri Launcher Architecture

```
launcher/
├── src-tauri/                    # Rust backend
│   ├── Cargo.toml
│   ├── build.rs
│   ├── tauri.conf.json
│   ├── capabilities/default.json
│   └── src/main.rs              # Tauri commands (download, verify, store)
│
├── src/                         # HTML/JS frontend (launcher UI)
│   ├── index.html               # Login + launcher screen
│   ├── styles.css
│   ├── launcher.js              # Main launcher logic
│   ├── updater.js               # Asset sync + patch logic
│   └── settings.js              # Settings screen
│
├── package.json                 # npm deps (@tauri-apps/cli)
├── build-windows.bat            # Windows build script
└── build-linux.sh               # Linux build script
```

---

## Distribution Flow

```
1. Admin publishes version via /api/admin/publishing/versions/{id}/publish
2. Admin generates assets via Phase 5 asset generation
3. Launcher reads /api/publishing/latest → checks version
4. If update available → launcher shows "Update Available"
5. User clicks "Update" → launcher syncs assets via /api/assets/manifest
6. Downloads only changed files (checksum comparison)
7. User clicks "Play" → Tauri webview opens game
8. JWT token passed from launcher session to game webview
```
