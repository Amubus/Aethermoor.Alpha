# Client Architecture (Phase 5.5)

## Overview

Aethermoor uses a **browser-embedded client** model. The game itself is pure HTML/JS
(`frontend/play.html`) served by the PHP backend. The Tauri launcher embeds this page in
a native window using the system WebView2 runtime — no separate game executable is needed.

## Distribution path (player perspective)

```
Download AethermoorLauncher.exe
        │
        ▼
NSIS installer → %ProgramFiles%\Aethermoor\
        │
        ▼
Launcher opens → Login → Version check → Asset sync
        │
        ▼
Play clicked → WebviewWindow loads {serverUrl}/game#launcher_token={jwt}
        │
        ▼
launcher_bridge.js reads fragment → stores JWT in sessionStorage → plays game
```

## Components

| Component | File | Role |
|---|---|---|
| Launcher executable | `launcher/src-tauri/` | Native host process (Rust) |
| Launcher UI | `launcher/src/` | Login/news/update/settings (HTML/JS) |
| Game client | `frontend/play.html` | The actual game (existing, reused) |
| Auth bridge | `frontend/js/launcher_bridge.js` | Reads JWT from URL fragment |
| API backend | `backend_php/` | All game logic (existing, reused) |

## What was reused (REUSE FIRST policy)

| Asset | Reused from | Notes |
|---|---|---|
| `frontend/play.html` | Phase 1 | Unchanged |
| `backend_php/` REST API | Phase 1–5 | All endpoints unchanged |
| `GET /api/auth/login` | Phase 1 | Launcher uses this for player auth |
| `GET /api/assets/manifest` | Phase 5 | Asset manifest for sync |
| `POST /api/publishing/latest` | Phase 3 | Version information |
| `setup/install.php` | Phase 1 | First-run DB installer |

## What was added (Phase 5.5)

- `GET /api/launcher/status` — server status for launcher login screen
- `GET /api/launcher/version-check` — current vs latest version comparison
- `GET /api/launcher/news` — news feed for launcher home screen
- `GET /api/launcher/manifest` — asset manifest with download URLs added
- `GET /api/launcher/patch-info` — incremental patch availability
- `POST /api/launcher/telemetry` — opt-in anonymous crash reporting
- `GET/POST /api/admin/releases/*` — admin release management
- `GET/POST /api/admin/launcher/news/*` — admin news management

## Shared hosting compatibility

All components run on Afrihost PHP/MySQL/Apache:

- Launcher binary is downloaded once and runs client-side
- Backend is standard PHP with no long-running processes
- Asset files served as static files from `world_data/assets/`
- No Node.js, Python, WebSockets, or VPS required

See [shared_hosting_distribution.md](shared_hosting_distribution.md) for deployment details.
