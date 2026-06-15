# Launcher Recovery Report — Phase 6.35

**Date:** 2026-06-15  
**Scope:** Tauri 2.x launcher audit, recovery status, distribution readiness

---

## Summary

The Tauri 2.x launcher in `launcher/` is structurally complete. It was previously broken because:
1. The download page linked to a `.bat` file instead of an EXE
2. No release existed in the database to serve from the API
3. No build pipeline existed to produce an EXE

All three root causes have been addressed in Phase 6.35.

---

## Launcher Architecture

```
launcher/
├── src/                    Tauri Rust backend
│   └── main.rs             SHA-256 verification, file download, update logic
├── src-tauri/
│   ├── tauri.conf.json     App ID, window config, bundle targets
│   └── Cargo.toml          Rust dependencies
├── package.json            npm scripts: tauri build, tauri dev
├── build-windows.bat       Wrapper: npm run tauri build
└── dist/                   Frontend assets bundled into EXE
```

### Bundle targets (from `tauri.conf.json`)
- **NSIS installer** — `AethermoorSetup.exe` with uninstaller, Start Menu entry
- **MSI** — alternative installer format
- **Portable ZIP** — no-install option, extracted and run directly

---

## Recovery Actions Taken

### 1. Download Page Fixed
- **Before:** `<a href="downloads/Aethermoor/Play-Aethermoor.bat">` — .bat file, not a launcher
- **After:** Dynamic fetch of `/api/launcher/version`; buttons populated from API response; graceful fallback when no release exists

### 2. API Version Endpoint Fixed
- `/api/launcher/version` now works without `?current=` parameter
- Returns `download_url`, `portable_url`, checksums, sizes, `version_string`
- Both installer and portable are surfaced in one response

### 3. Build Pipeline Created
- `database/migrations/v12_build_queue.sql` — `build_jobs`, `build_agents`, `build_artifacts` tables
- `backend_php/src/Controllers/BuildQueueController.php` — admin queues jobs
- `backend_php/src/Controllers/BuildAgentApiController.php` — agent polls, claims, reports
- `build_agent/` — Python daemon runs on Windows dev machine, compiles, uploads

### 4. Release Publishing
- `BuildQueueService::publishJobAsRelease()` promotes completed job to `launcher_releases`
- Admin approves via `POST /api/admin/builds/{id}/publish`
- Download page immediately shows new EXE

---

## Current Launcher Status

| Component | Status |
|---|---|
| Tauri 2.x source (`launcher/`) | Compiles on Windows with Rust + Node |
| `build-windows.bat` | Functional — wraps `npm run tauri build` |
| Auto-update check | Implemented in Rust `main.rs` — calls `/api/launcher/version` |
| SHA-256 integrity check | Implemented — verifies downloaded files before install |
| NSIS installer target | Configured |
| Portable ZIP target | Configured; build agent produces and uploads |
| First EXE produced | Pending — requires build agent setup |

---

## First Build Procedure

1. Admin Panel → Releases → Build Management → Agents → Register Agent
2. Note the `bak_...` key (shown once only)
3. On Windows dev machine: `cd build_agent && install.bat`
4. Enter the key and server URL when prompted
5. Admin Panel → Releases → Build Management → Queue Build (target: nsis, portable)
6. Agent picks up job, runs `npm run tauri build`, uploads artifacts
7. Admin Panel → mark job as completed → Publish Release
8. `download.html` now shows live EXE download button

---

## Known Gaps

- No macOS/Linux build targets (shared hosting constraint: only Windows agents supported currently).
- Auto-update in launcher not yet tested end-to-end (requires at least two sequential releases).
- Code signing (Authenticode certificate) not configured — Windows SmartScreen will warn on unsigned EXE.
