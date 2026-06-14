# End-to-End Distribution Test (Phase 5.5)

## Overview

This document describes the complete test procedure for verifying that a non-technical
player can Download → Install → Launch → Update → Repair without using the browser.

## Test environments

| Environment | Purpose |
|---|---|
| Local (php -S localhost:8000) | API unit + integration tests |
| Staging server | Full end-to-end before production push |
| Production (Afrihost) | Final validation post-deploy |

## System 13: Admin release flow

### Step 1 — Apply migration

```sql
SOURCE database/migrations/v7_phase55_launcher.sql;
```

Verify: `SHOW TABLES LIKE 'launcher_%';` → 4 tables: `launcher_news`, `launcher_releases`,
`launcher_telemetry`, `launcher_patches`.

### Step 2 — Run Phase 5.5 smoke test

```bash
php -S localhost:8000 -t backend_php/public backend_php/public/index.php &
php tests/integration/phase55_smoke_test.php
```

Expected: `PASS: 36   FAIL: 0`

### Step 3 — Admin publishes a test release

1. `POST /api/admin/releases` with version `1.0.0`, download URL, checksum
2. `POST /api/admin/releases/{id}/publish`
3. `GET /api/launcher/version-check?current=0.0.0` → `update_available: true`

### Step 4 — Admin creates news item

1. `POST /api/admin/launcher/news` with title, body, category: "update"
2. `GET /api/launcher/news` → item appears in array

### Step 5 — Admin registers patch

1. `POST /api/admin/releases/patches` with from_version, to_version, URL, checksum
2. `GET /api/launcher/patch-info?from=0.0.0&to=1.0.0` → `available: true`

### Step 6 — Admin rollback test

1. `POST /api/admin/releases/{id}/rollback`
2. `GET /api/launcher/version-check?current=0.0.0` → `update_available: false` (or previous version is latest)
3. Re-publish: `POST /api/admin/releases/{id}/publish`

---

## System 14: Player flow

### Step 1 — Build launcher (local)

```bat
cd launcher
npm install
npm run tauri build
```

Expected: `src-tauri/target/release/bundle/nsis/AethermoorLauncher_1.0.0_x64-setup.exe`

### Step 2 — Install on test machine

1. Run the NSIS installer
2. Accept SmartScreen (unsigned)
3. Choose install directory → click Install
4. Verify shortcut appears on desktop and in Start Menu

### Step 3 — Login

1. Open launcher from desktop shortcut
2. Login screen appears within 2 seconds
3. Server status shows "Server online"
4. Enter credentials → click Login
5. Main screen appears with news and version info

### Step 4 — Asset sync

1. Version check runs automatically after login
2. If assets are missing: progress bar appears, files download
3. Progress completes → Play button becomes active

### Step 5 — Launch game

1. Click **Play Aethermoor**
2. New window opens at `{serverUrl}/game`
3. Game loads and player is authenticated (no login prompt)
4. Verify `sessionStorage.getItem('auth_token')` in game window dev tools is non-null

### Step 6 — Repair

1. Click **Repair** button
2. Confirm dialog
3. Progress bar shows re-download
4. Completes without error → Play button re-enables

### Step 7 — Settings

1. Click Settings
2. Verify Server URL field shows `https://aethermoor.tech`
3. Change telemetry checkbox → Save
4. Re-open Settings → change persisted

### Step 8 — Logout + remember-me

1. Click Logout → Login screen appears
2. Re-login with "Remember me" checked
3. Close launcher → reopen → Main screen appears without login prompt
4. Click Logout → Login screen → close and reopen → Login screen appears (token cleared)

---

## Acceptance criteria

| # | Criterion | Pass? |
|---|---|---|
| 1 | NSIS installer installs without error | |
| 2 | Desktop + Start Menu shortcuts created | |
| 3 | Launcher opens in < 3 seconds | |
| 4 | Login succeeds with valid credentials | |
| 5 | News items load from server | |
| 6 | Asset sync runs and completes | |
| 7 | Play opens game window with authentication | |
| 8 | Game is playable (character loads, combat works) | |
| 9 | Repair re-downloads all assets | |
| 10 | Settings persist across restarts | |
| 11 | Smoke test: 36/36 pass | |
| 12 | Admin can publish/rollback without code changes | |

## Known gaps / out of scope for Phase 5.5

- macOS/Linux launcher builds (build scripts provided but not tested)
- Automatic in-app launcher self-update (current flow: download new installer manually)
- Delta binary patching of the launcher EXE itself
- Code signing of the NSIS installer (requires EV certificate, ~$300/year)
