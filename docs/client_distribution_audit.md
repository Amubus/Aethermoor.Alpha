# Client Distribution Audit

**Date**: 2026-06-14
**Phase**: 5.5 Pre-Implementation Audit
**Status**: Complete — Proceed to Implementation

---

## Executive Summary

Aethermoor currently operates entirely as a browser-based game. A minimal batch-file launcher exists but provides no real launcher features. The Python/PyInstaller build infrastructure is referenced but the Python source is missing. No Electron or Tauri implementation exists. The server-side distribution infrastructure (Phase 3 ClientPublishingController, Phase 5 AssetManifestService) is complete and solid. The gap is entirely on the client side.

**Overall client distribution completeness: 35%**
- Server-side distribution infrastructure: 95% complete
- Browser client experience: 100% complete
- Desktop launcher (real): 0% (batch file only, no UI)
- Asset sync client logic: 0%
- Auto-updater client: 0%
- Desktop installer: 0%

---

## Component Inventory

### Existing: Windows Batch Launcher

| Item | Value |
|------|-------|
| Path | `website/downloads/Aethermoor/Play-Aethermoor.bat` |
| Size | 548 bytes |
| Status | **Functional — Prototype** |
| What it does | Opens `https://aethermoor.tech/game` in the default browser |
| Verdict | Does not constitute a launcher. Replace with Tauri app. |

```batch
set SERVER_URL=https://aethermoor.tech
start "" "%SERVER_URL%/game"
```

This is a bookmark, not a launcher.

---

### Existing: Python/PyInstaller Build System

| Item | Value |
|------|-------|
| Path | `website/downloads/Aethermoor/build.bat`, `build.sh` |
| Status | **Partial — Source Missing** |
| What it does | Build scripts for PyInstaller that would compile `aethermoor_simple.py` into a .exe |
| Issue | `aethermoor_simple.py` does not exist anywhere in the repository |
| Verdict | Build infrastructure without source. Cannot be reused as-is. Replace required. |

---

### Existing: MonoGame C# Client (FallenEmpire)

| Item | Value |
|------|-------|
| Path | `Game/client/` |
| Binary | `Game/client/publish/FallenEmpire.exe` |
| Status | **Complete — Branded Wrong** |
| What it does | Full C# MonoGame desktop client, connects to C# microservices backend |
| Issue | Branded "FallenEmpire", targets C# microservices (Game/ stack) — not the PHP backend |
| Verdict | **Not reusable** for Phase 5.5. It connects to a completely different backend architecture. |

---

### Existing: PHP Installer

| Item | Value |
|------|-------|
| Path | `setup/install.php` |
| Status | **Complete — Verified Working** |
| What it does | One-time server-side installer (creates DB schema, admin account, config.php, JWT secret) |
| Verdict | **Reuse** — already complete, no changes needed. |

---

### Existing: Client Publishing API (Phase 3)

| Item | Value |
|------|-------|
| Path | `backend_php/src/Controllers/ClientPublishingController.php` |
| Endpoints | CRUD for client_versions, publish/rollback, manifest, patch notes |
| Status | **Complete — Production Ready** |
| Verdict | **Reuse and extend** — add launcher-specific public endpoints. |

---

### Existing: Asset Manifest System (Phase 5)

| Item | Value |
|------|-------|
| Path | `backend_php/src/Services/AssetManifestService.php` |
| Endpoints | `GET /api/assets/manifest` (public), `GET /api/admin/assets/manifest` |
| Status | **Complete** |
| Verdict | **Reuse directly** — already has checksums, type directories, patch packaging. |

---

### Existing: Frontend Browser Client

| Item | Value |
|------|-------|
| Path | `frontend/` |
| Entry | `frontend/play.html` |
| Size | 60+ JS files, full game experience |
| Status | **Complete — Production** |
| Verdict | **Embed directly in Tauri webview**. This is the game the launcher will launch. |

---

### Existing: Website Portal

| Item | Value |
|------|-------|
| Path | `website/` |
| Download page | `website/download.html` |
| Status | **Complete** |
| Verdict | **Update download page** to point to Tauri installer instead of batch file. |

---

### Existing: Phase 3 Architecture Docs (Specified, Not Implemented)

| Document | Content | Status |
|----------|---------|--------|
| `docs/launcher_architecture.md` | Electron launcher spec | Spec only — no implementation |
| `docs/client_architecture.md` | Browser + Electron target | Spec only |
| `docs/patching_architecture.md` | Delta patch API | API built, client missing |
| `docs/asset_distribution.md` | CDN + cache strategy | Architecture only |

These documents specified Electron. Phase 5.5 will replace this with Tauri (see `client_architecture_decision.md`).

---

### Missing (Gaps That Must Be Built)

| Missing Component | Impact | System |
|-------------------|--------|--------|
| Tauri launcher app | No desktop launcher | System 1 |
| Tauri installer (.exe setup) | No installable package | System 3 |
| Asset sync client logic | No local asset cache | System 7 |
| Auto-updater (client side) | Manual updates only | System 6 |
| Repair mechanism | No one-click repair | System 8 |
| Launcher news backend | No news feed | System 1 |
| Release management dashboard | Admin can't publish without code | System 10 |
| Telemetry collection | No crash reporting | System 9 |
| Launcher public API (`/api/launcher/*`) | No launcher-specific endpoints | System 1 |
| `v7_phase55_launcher.sql` migration | No `launcher_news` / `launcher_telemetry` tables | — |

---

## Component Classification Summary

| Component | Classification | Action |
|-----------|---------------|--------|
| Batch launcher | Replace Required | Superseded by Tauri |
| Python build (no source) | Replace Required | Tauri build pipeline |
| FallenEmpire C# client | Obsolete | Not applicable — wrong backend |
| PHP installer | Complete | Reuse unchanged |
| ClientPublishingController | Complete | Reuse + extend |
| AssetManifestService | Complete | Reuse unchanged |
| Frontend browser client | Complete | Embed in Tauri webview |
| Website download page | Partially Complete | Update download link |
| Phase 3 launcher arch docs | Obsolete | Replace with Tauri docs |

---

## Server-Side Readiness

The PHP backend is **fully ready** to support a desktop launcher:

- `POST /api/auth/login` — launcher login
- `GET /api/publishing/latest` — latest version (public, existing)
- `GET /api/assets/manifest` — asset manifest with checksums (public, Phase 5)
- `GET /api/admin/publishing/versions/{id}/manifest` — detailed version manifest
- All endpoints are REST + JSON, CORS-ready, shared-hosting compatible

Only additions needed: `GET /api/launcher/news`, `GET /api/launcher/status`, `POST /api/launcher/telemetry`

---

## Shared Hosting Compatibility Assessment

| Concern | Status | Notes |
|---------|--------|-------|
| PHP 8.x | OK | All backend is PHP 8.x |
| MySQL | OK | All storage is MySQL |
| Static file serving | OK | Apache serves assets from world_data/ |
| Large file downloads | OK | Patch packages served as static files |
| WebSocket requirement | None | Launcher uses polling REST, not WebSocket |
| Long-running processes | None | All endpoints are short-lived |
| VPS requirement | None | Everything runs on shared hosting |

---

## Recommendation

Build a **Tauri 2.x launcher** (see `client_architecture_decision.md`). Tauri is the correct choice for 2026 and replaces the never-implemented Electron spec. Reuse all server-side infrastructure unchanged. The launcher embeds `frontend/play.html` directly in the Tauri webview, providing the same full game experience in a native desktop window with local asset caching.
