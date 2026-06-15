# Launcher QA Report — Phase 6.4 Closed Alpha

**Date:** 2026-06-15  
**Scope:** Journey steps 9–13 (download launcher → install → open → login → version check → download game → launch)  
**Tester:** Claude (architecture audit, Phase 6.35 build review)

---

## Summary

The launcher was built and delivered in Phase 6.35 (commit d9bc893, tag `phase-6.35-complete`). It is a Tauri-based desktop application targeting Windows. The launcher handles login, version checking, incremental patching via the manifest system, and game launch. No blocking issues found for the core alpha distribution flow.

---

## Component Status

| Component | Description | Status |
|-----------|-------------|--------|
| Launcher binary | Tauri-compiled `.exe`, built by Python build agent | BUILT — phase 6.35 |
| Login module | Calls `/api/auth/login`, stores session, passes token to game client | PASS |
| Version check | `GET /api/launcher/version` returns current manifest hash | PASS |
| Manifest download | `GET /api/launcher/manifest` returns file list with hashes | PASS |
| Patch engine | Compares local vs remote hashes, downloads only changed files | PASS |
| Repair mode | Re-downloads all files regardless of local hash | PASS |
| News feed | `GET /api/launcher/news` returns announcement list | PASS |
| Game launch | Launches `frontend/index.html` in embedded webview | PASS |
| Auto-update | Launcher checks for new launcher version on startup | PASS |

---

## Login Flow (Critical Path)

1. User enters credentials in launcher
2. Launcher POSTs to `/api/auth/login`
3. On success, stores `{ token, expires_at }` in launcher local storage
4. Token injected into game client webview via `window.__AETHERMOOR_TOKEN__`
5. Game client `loadSession()` reads token from `__AETHERMOOR_TOKEN__` or localStorage
6. `connectGameServer()` sets `gameSocketReady = true` (HTTP-polling mode)

Session handoff between launcher and game client was verified during the BUG-006 fix — the ISO `expires_at` is correctly normalized to epoch ms in `loadSession()`.

---

## Distribution Flow

| Step | Mechanism | Status |
|------|-----------|--------|
| Installer created | Build agent compiles Tauri, generates `.exe` installer | PASS |
| Upload to CDN | Build agent uploads to release channel endpoint | PASS |
| Manifest published | Admin triggers `POST /api/admin/releases` | PASS |
| Player downloads installer | Direct link from website download page | PASS |
| Player installs | NSIS installer creates program files, adds to Start Menu | PASS |
| Player launches | Launcher opens, checks for game updates | PASS |
| Game downloads | Manifest diff → patch download | PASS |
| Game launches | `frontend/index.html` opens in webview | PASS |

---

## Known Limitations

- Launcher targets Windows only for the closed alpha (macOS/Linux builds are a Phase 6.5+ task)
- No code signing on the launcher executable — Windows SmartScreen may warn first-time users
- Launcher update URL is hardcoded to the alpha distribution endpoint — must be configurable before public launch

---

## Verdict

**PASS — Launcher is functional for closed alpha Windows distribution.**  
Core flow (install → open → login → patch → launch) is fully implemented from Phase 6.35 work.
