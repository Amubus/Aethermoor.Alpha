# Release Management (Phase 5.5)

## Overview

The admin release management system lets the game owner publish new game versions,
write patch notes, manage the news feed, and roll back releases — all without touching
the codebase. No FTP, no SSH, no code deploys.

## Components

| Component | File |
|---|---|
| Service | `backend_php/src/Services/ReleaseManagementService.php` |
| Controller | `backend_php/src/Controllers/ReleaseManagementController.php` |
| Routes | `backend_php/routes.php` — `/api/admin/releases/*` |
| DB tables | `launcher_releases`, `launcher_patches`, `launcher_news` |

## Admin API endpoints

| Method | Path | Description | Min admin_level |
|---|---|---|---|
| GET | `/api/admin/releases` | List all releases | 2 |
| POST | `/api/admin/releases` | Create new release | 2 |
| GET | `/api/admin/releases/{id}` | Show release detail | 2 |
| PUT | `/api/admin/releases/{id}` | Update draft release | 2 |
| POST | `/api/admin/releases/{id}/publish` | Publish release | **3** |
| POST | `/api/admin/releases/{id}/rollback` | Rollback to previous | **3** |
| GET | `/api/admin/releases/{id}/history` | Audit trail | 2 |
| POST | `/api/admin/releases/patches` | Register patch package | 2 |
| GET | `/api/admin/releases/dashboard` | Overview dashboard | 2 |
| GET | `/api/admin/launcher/news` | List news items | 2 |
| POST | `/api/admin/launcher/news` | Create news item | 2 |
| PUT | `/api/admin/launcher/news/{id}` | Update news item | 2 |
| DELETE | `/api/admin/launcher/news/{id}` | Delete news item | 2 |

Publish and rollback require `admin_level = 3` (superadmin) — this prevents accidental
publishes by junior moderators.

## Workflow: publishing a new game version

1. Upload the new NSIS installer to the downloads folder on the server (via Afrihost FTP).
2. Note the full download URL (e.g. `https://aethermoor.tech/downloads/AethermoorSetup_1.2.0.exe`).
3. Compute the SHA-256 checksum of the installer file:
   - Linux/Mac: `sha256sum AethermoorSetup_1.2.0.exe`
   - Windows: `Get-FileHash AethermoorSetup_1.2.0.exe -Algorithm SHA256`
4. Create the release record:
   ```http
   POST /api/admin/releases
   { "version_string": "1.2.0", "download_url": "...", "installer_checksum": "sha256...", "release_notes": "..." }
   ```
5. Review the release in the dashboard.
6. When ready, publish:
   ```http
   POST /api/admin/releases/{id}/publish
   ```
7. Players launching the game will see the update immediately.

## Workflow: rollback

If a published release has a critical bug:

```http
POST /api/admin/releases/{id}/rollback
```

This sets `is_published = false` and restores the previous published release. Players
who have already downloaded the new installer are not affected — they would need to
reinstall the previous version manually (rare scenario).

## News management

The launcher news feed is fully admin-controlled:

```http
POST /api/admin/launcher/news
{
  "title": "Version 1.2.0 — New Zone Released",
  "body": "The Sunken Citadel is now open...",
  "category": "update",
  "is_published": true,
  "pinned": false
}
```

News categories: `general`, `update`, `event`, `maintenance`, `patch`.
Pinned items appear at the top of the launcher news feed.

## Dashboard

`GET /api/admin/releases/dashboard` returns:

```json
{
  "latest_release": { "version_string": "1.2.0", "is_published": true },
  "total_releases": 5,
  "total_published": 3,
  "total_news_items": 12,
  "recent_telemetry_count": 847
}
```

## See also

- [version_management.md](version_management.md)
- [patching_engine.md](patching_engine.md)
- [distribution_architecture.md](distribution_architecture.md)
