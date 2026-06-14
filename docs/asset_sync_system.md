# Asset Sync System (Phase 5.5)

## Overview

The asset sync system downloads missing or changed game assets on every launcher startup,
using SHA-256 checksums to avoid re-downloading unchanged files. Only the `updater.js`
module and Tauri's Rust commands are involved — no external dependencies.

## Implementation

`launcher/src/updater.js` — `AssetUpdater` class

```js
const updater = new AssetUpdater(serverUrl, jwt);
const result  = await updater.sync({ forceAll, onProgress });
// result: { downloaded: N, verified: M, failed: [] }
```

## Sync algorithm

```
1. GET /api/launcher/manifest
        │
2. For each manifest entry:
   invoke('asset_is_cached', { relativePath: entry.path, checksum: entry.checksum })
        │
        ├── true  → skip (file exists + checksum matches)
        └── false → add to download queue
                │
3. For each entry in queue (sequentially):
   invoke('asset_local_path', { relativePath })  → destPath
   invoke('download_file',    { url, destPath }) → bytes written
   invoke('verify_file_checksum', { path: destPath, expected: entry.checksum })
        │
        └── mismatch → log error, add to failed[], continue
```

## Progress reporting

`onProgress(percent, detail)` is called at key points:

| Phase | Progress range |
|---|---|
| Fetching manifest | 2% |
| Checking local cache (one call per entry) | 10–20% |
| Downloading (N files) | 20–95% |
| Complete | 100% |

## Repair mode

`forceAll: true` skips the `asset_is_cached` check and queues every manifest entry for
re-download. Called by the Repair button after `clear_asset_cache` clears the local cache.

## Local storage

Assets are stored under `%AppData%\Aethermoor\assets\{relative_path}`:

```
%AppData%\Aethermoor\assets\
├── sprites\
│   ├── sprite_elf_warrior_v3.png
│   └── ...
├── portraits\
├── items\
└── monsters\
```

The directory structure mirrors `world_data/assets/` on the server.

## Error handling

- Network errors: logged, entry added to `failed[]`, sync continues (partial success)
- Checksum mismatch after download: logged, entry added to `failed[]`, corrupted file left
  in place (next launch detects mismatch and re-downloads)
- Missing `download_url` in manifest entry: skipped (asset not yet ready for distribution)

## Shared hosting compatibility

The download source is Apache static file serving from `world_data/assets/`. No PHP
execution, streaming, or special server configuration is required. All files are plain
HTTP GETs. Afrihost supports static file downloads without any additional setup.

## See also

- [manifest_system.md](manifest_system.md)
- [repair_system.md](repair_system.md)
- `launcher/src/updater.js`
