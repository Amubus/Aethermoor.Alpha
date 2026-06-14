# Manifest System (Phase 5.5)

## Overview

The manifest system provides a canonical list of all published game assets, including
their local path, file size, SHA-256 checksum, and download URL. The launcher uses
the manifest to determine which assets need to be downloaded or updated.

## Two manifest endpoints

| Endpoint | Purpose | Auth |
|---|---|---|
| `GET /api/assets/manifest` | Phase 5 asset manifest (admin/internal) | JWT required |
| `GET /api/launcher/manifest` | Phase 5.5 public manifest with download URLs | Public |

The launcher uses `/api/launcher/manifest`. It wraps the Phase 5 `AssetManifestService`
and adds `download_url` to each entry — derived from the server's own base URL.

## Manifest response format

```json
{
  "ok": true,
  "data": {
    "generated_at": "2026-06-14T12:00:00Z",
    "total": 42,
    "assets": [
      {
        "content_key": "sprite_elf_warrior_v3",
        "asset_type": "sprite",
        "path": "sprites/sprite_elf_warrior_v3.png",
        "checksum": "e3b0c44298fc...",
        "size": 4096,
        "width": 64,
        "height": 64,
        "download_url": "https://aethermoor.tech/world_data/assets/sprites/sprite_elf_warrior_v3.png"
      }
    ]
  }
}
```

## Checksum verification

All checksums are **SHA-256 hex strings**, computed at publish time by
`AssetStorageService::publish()` and stored in `asset_manifest.checksum`.

The Tauri command `verify_file_checksum(path, expected)` recomputes the local SHA-256
and compares it, ensuring bit-for-bit integrity of every downloaded file.

## Manifest rebuild

The manifest is rebuilt automatically whenever an asset is published or rolled back:

```php
// in AssetAuditService::publishDraft() and rollbackDraft():
$this->manifestService->rebuildManifestFile();
```

The JSON file is written to `world_data/manifest.json` and served statically by Apache —
no PHP overhead for subsequent reads.

## Launcher sync flow

```
GET /api/launcher/manifest
        │
        ▼
For each entry:
  invoke('asset_is_cached', {relativePath, checksum})
        │
        ├── true  → skip (up to date)
        └── false → add to download queue
                        │
                        ▼
              invoke('download_file', {url, destPath})
                        │
                        ▼
              invoke('verify_file_checksum', {path, expected})
```

See [asset_sync_system.md](asset_sync_system.md) for the full implementation.
See [patching_engine.md](patching_engine.md) for incremental patch packages.
