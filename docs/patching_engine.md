# Patching Engine (Phase 5.5)

## Overview

The patching engine enables **incremental updates** — players download only the files
that changed between their installed version and the current release. This minimizes
download size and respects players on slow connections.

## Two update paths

| Path | When used | What is downloaded |
|---|---|---|
| Full installer | Major launcher version bump | New NSIS installer (~5 MB + game assets) |
| Asset manifest sync | Any launch (automatic) | Only changed/missing asset files |
| Patch package | Optional (admin-registered) | ZIP of changed assets for a specific version span |

The manifest sync (see [asset_sync_system.md](asset_sync_system.md)) is the primary
update path for routine asset updates. Patch packages are optional and intended for
large coordinated releases.

## Database table: `launcher_patches`

```sql
from_version    VARCHAR(32)  -- e.g. "1.0.0"
to_version      VARCHAR(32)  -- e.g. "1.1.0"
patch_url       TEXT         -- URL of the patch ZIP
patch_checksum  CHAR(64)     -- SHA-256 of the ZIP
patch_size      INT UNSIGNED -- bytes
is_ready        TINYINT(1)   -- admin marks ready after upload
created_at      DATETIME
```

## Admin: registering a patch

Via the Release Management admin dashboard or API:

```http
POST /api/admin/releases/patches
Authorization: Bearer {admin_token}
Content-Type: application/json

{
  "from_version": "1.0.0",
  "to_version": "1.1.0",
  "patch_url": "https://aethermoor.tech/downloads/patch-1.0.0-to-1.1.0.zip",
  "patch_checksum": "sha256hex...",
  "patch_size": 102400
}
```

## Launcher: checking for a patch

```http
GET /api/launcher/patch-info?from=1.0.0&to=1.1.0
```

Response:
```json
{
  "ok": true,
  "data": {
    "available": true,
    "patch": {
      "patch_url": "https://aethermoor.tech/downloads/patch-1.0.0-to-1.1.0.zip",
      "patch_checksum": "sha256hex...",
      "patch_size": 102400
    }
  }
}
```

## Patch package format

A patch ZIP contains only the changed files, preserving the relative path structure
used in `world_data/assets/`. The launcher extracts it into the local asset cache.
After extraction, checksum verification runs on each file from the manifest.

## Patch size minimization (governance rule)

- Asset files are never re-downloaded if their checksum matches (manifest sync)
- Patch packages are optional complements, not replacements, for the manifest sync
- Admins should only register patches for coordinated multi-asset releases where
  the patch ZIP would be significantly smaller than downloading all changed assets individually

## See also

- [manifest_system.md](manifest_system.md)
- [asset_sync_system.md](asset_sync_system.md)
- [release_management.md](release_management.md)
