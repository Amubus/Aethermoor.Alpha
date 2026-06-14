# Aethermoor — Client Distribution Architecture (Phase 2 · System 8)

> **Status:** Architecture defined. Browser client verified working (Phase 1.5).
> Electron client and launcher are specified here for Phase 3 implementation.

## Overview

Aethermoor supports two client delivery modes:

| Mode | Technology | Target | Status |
|---|---|---|---|
| **Browser client** | HTML/JS served from Apache | Any modern browser | ✅ Working (Phase 1.5) |
| **Electron client** | Electron wrapper + launcher | Windows (primary) | 📋 Specified (Phase 3) |

Both modes target the **same PHP REST API** — the client is purely presentational.
No server changes are needed to support Electron.

## Browser client (current)

```
Player ──► https://aethermoor.com/play.html
              └─► frontend/js/api_client.js (AethermoorAPI class)
                    └─► POST /api/* (JWT Bearer)
                          └─► backend_php/ (PHP + MariaDB)
```

`frontend/js/api_client.js` provides:
- JWT auth (localStorage, with Node.js fallback for testing)
- `pollZone()` — 500ms polling loop replacing WebSockets
- Automatic token refresh and re-login prompt

## Electron client architecture (Phase 3)

```
client/
  main.js              — Electron main process
  preload.js           — Context bridge (ipcRenderer → renderer)
  renderer/            — Copy/symlink of frontend/ (browser client)
  launcher/
    launcher.html      — Launcher window (server select, patch notes, login)
    update.js          — Auto-update logic (downloads new versions)
  assets/              — Local asset cache (textures, sounds)
  package.json         — Electron app config
```

### Main process responsibilities
- Display the launcher window on startup
- Check for updates via `GET /api/launcher/version`
- Download and apply patches (delta or full)
- Open the game window after login
- Persist user preferences (server URL, window position, graphics settings)

### Launcher flow

```
Electron starts
  ├─ Show launcher.html
  ├─ GET /api/launcher/version → compare to app version
  │     ├─ Up to date: proceed to login
  │     └─ Outdated:   download update → apply → restart
  ├─ User enters credentials → POST /api/auth/login
  └─ Open game window → load frontend/play.html (same as browser)
```

## Launcher architecture (Phase 3)

See [`docs/launcher_architecture.md`](launcher_architecture.md).

## Patching architecture (Phase 3)

See [`docs/patching_architecture.md`](patching_architecture.md).

## Asset distribution (Phase 3)

See [`docs/asset_distribution.md`](asset_distribution.md).

## Version endpoint (Phase 2)

Added to support the launcher's version check:

```
GET /api/admin/version
→ { schema_version: 3, applied_at: "...", php_version: "8.3.x", history: [...] }
```

A public `/api/version` endpoint (no auth) will be added in Phase 3 for the
launcher to check without a JWT token.

## Security considerations

- The Electron client communicates over HTTPS only (cert pinning optional).
- The API server is the same as the browser version — no separate game server.
- Electron's `nodeIntegration` must be disabled; use `contextBridge` for IPC.
- Auto-update downloads must be verified with a SHA256 checksum before applying.
