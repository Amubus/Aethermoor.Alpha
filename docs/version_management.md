# Version Management (Phase 5.5)

## Overview

Aethermoor uses **semantic versioning** (`MAJOR.MINOR.PATCH`) for both the launcher
and the game client. The `ReleaseManagementService` (PHP) manages the server-side release
records; the launcher reads the public API to determine whether an update is available.

## Version sources

| Component | Where version is stored |
|---|---|
| Launcher | `launcher/src-tauri/tauri.conf.json` → `version` field |
| Game (server) | `launcher_releases` table, `version_string` column |
| Installed version | `%AppData%\Aethermoor\launcher-settings.json` → `installed_version` key |

## Database table: `launcher_releases`

```sql
version_string  VARCHAR(32)  UNIQUE NOT NULL  -- must match /^\d+\.\d+\.\d+/
is_published    TINYINT(1)   DEFAULT 0
is_mandatory    TINYINT(1)   DEFAULT 0
min_launcher_ver VARCHAR(32)          -- minimum launcher version required
download_url    TEXT                  -- full URL to NSIS installer
installer_checksum CHAR(64)           -- SHA-256 of installer file
installer_size  INT UNSIGNED          -- bytes
release_notes   TEXT
created_at / published_at / rolled_back_at / created_by
```

## Validation rules

- `version_string` must match `/^\d+\.\d+\.\d+/` — validated in `ReleaseManagementService::create()`
- Duplicate versions are rejected with HTTP 409
- Only one release can be `is_published = 1` at any time (rollback clears the flag)

## Version comparison

PHP's `version_compare()` is used throughout:

```php
version_compare($latestVer, $currentVer, '>') // → update available
```

The launcher passes its `installed_version` as a query parameter to
`GET /api/launcher/version-check?current={ver}` and receives:

```json
{
  "latest": { "version_string": "1.2.0", "download_url": "...", "is_mandatory": false },
  "update_available": true,
  "mandatory": false,
  "patch_notes": "- Fixed combat bug\n- New zone"
}
```

## Lifecycle

```
Admin creates release (draft)
        │
Admin publishes release (admin_level 3 required)
        │
Launcher detects update → shows "Update & Play"
        │
Player updates → installs new version → launcher saves installed_version
        │
Admin can rollback (sets is_published = false, restores previous published release)
```

## Mandatory updates

If `is_mandatory = true` on the latest release:
- The launcher shows "Update & Play" and disables the Play button until updated.
- Players cannot skip mandatory updates (security patches, breaking schema changes).

## See also

- [release_management.md](release_management.md) — admin workflow
- [patching_engine.md](patching_engine.md) — incremental patch system
