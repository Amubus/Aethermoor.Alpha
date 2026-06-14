# Asset Distribution Pipeline

## Overview

Published game assets are distributed to players via the launcher. The pipeline moves assets from the admin staging area to `world_data/`, writes a versioned `manifest.json`, and packages patch bundles for distribution.

## Distribution Flow

```
Generate → Review → Approve → Publish
                                 ↓
                     world_data/assets/{type}/{key}.png
                                 ↓
                     world_data/assets/manifest.json rebuilt
                                 ↓
                     Launcher fetches manifest on startup
                                 ↓
                     Launcher downloads new/changed assets
                                 ↓
                     Game client reads assets from local cache
```

## File Locations

| Stage | Path |
|-------|------|
| Staging (draft) | `backend_php/storage/assets/{typeDir}/{draftKey}.png` |
| Published | `world_data/assets/{typeDir}/{contentKey}.png` |
| Manifest | `world_data/assets/manifest.json` |
| Patch bundles | `world_data/patches/{versionTag}/` |

### Type Directory Mapping

| Asset Type | Directory |
|------------|-----------|
| sprite | sprites/ |
| portrait | portraits/ |
| item_icon | items/ |
| equipment | equipment/ |
| monster | monsters/ |
| npc_art | npcs/ |
| boss_art | bosses/ |
| world | world/ |
| tile | tiles/ |

## Manifest File Format

`world_data/assets/manifest.json` is rebuilt by `AssetManifestService::rebuildManifestFile()` on every publish or rollback.

```json
{
  "version": "2026-06-14T12:00:00Z",
  "generated_at": 1718359200,
  "assets": {
    "sprite": {
      "sprite_warrior_idle_south": {
        "path": "assets/sprites/sprite_warrior_idle_south.png",
        "checksum": "sha256:abc123...",
        "width": 64,
        "height": 64,
        "format": "png",
        "published_at": "2026-06-14 11:55:00"
      }
    },
    "portrait": { ... },
    "item_icon": { ... }
  }
}
```

The launcher compares local checksums against the manifest to determine which files need downloading.

## Launcher Integration Endpoints

### Public Manifest Summary

```
GET /api/assets/manifest
```

No authentication required. Returns manifest version, generation timestamp, and per-type asset counts. The launcher calls this on startup to check for updates.

### Patch Packaging

```
POST /api/admin/assets/package-patch
{"version": "v1.2.0"}
Authorization: Bearer {admin_token}  (admin_level >= 2)
```

Copies all published assets and `manifest.json` into `world_data/patches/v1.2.0/`. Returns:

```json
{
  "ok": true,
  "data": {
    "ok": true,
    "path": "C:/Aethermoor/world_data/patches/v1.2.0",
    "file_count": 87
  }
}
```

The patch directory can be zipped and hosted on a CDN or file server. The launcher downloads only changed files by comparing checksums.

## Rollback

```
POST /api/admin/assets/rollback
{"asset_type": "sprite", "content_key": "sprite_warrior_idle_south"}
```

1. Deactivates current manifest entry (sets `is_active = 0`)
2. Re-publishes the previous published version's file (copies back to `world_data/`)
3. Rebuilds `manifest.json`

Players will receive the rolled-back version on their next launcher sync.

## Patch Delivery Strategies

### Manual Patch Bundle

Package via `POST /api/admin/assets/package-patch`, host the directory, have the launcher download.

### Full Sync

Launcher downloads the full manifest and syncs all files whose checksums differ from local. Simpler but downloads everything.

### Incremental Sync

Launcher compares manifest `generated_at` timestamp; if newer, downloads only assets where the checksum differs. Efficient for large asset sets.

## Checksum Integrity

Each published file has its SHA-256 checksum stored in `asset_manifest.checksum` and included in `manifest.json`. The launcher can verify file integrity after download. The game client can also verify on load.

## Security

- `GET /api/assets/manifest` is public (no auth) so the launcher can check for updates before the player logs in
- All write operations (publish, rollback, package-patch) require `admin_level >= 2`
- API keys are never included in manifests or patch bundles
- Staging files (`storage/assets/`) are not publicly accessible (outside `public/`)
