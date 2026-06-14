# Aethermoor — Patching Architecture (Phase 2 · System 8c)

> **Status:** Specified. Implementation is Phase 3.

## Overview

The Aethermoor patching system delivers game updates to Electron clients without
requiring a full reinstall. Browser clients always receive the latest code from
the server on each page load.

## Version naming

`MAJOR.MINOR.PATCH` — semantic versioning.
- MAJOR: breaking API change
- MINOR: new gameplay system
- PATCH: bug fix or balance change

## Patch delivery API (server-side)

These endpoints will be added in Phase 3:

```
GET /api/launcher/version
→ {
    "version": "0.3.1",
    "download_url": "https://cdn.aethermoor.com/patches/0.3.1.zip",
    "checksum": "sha256:abc123...",
    "min_version": "0.2.0",
    "patch_notes": "Party system, instance support",
    "release_date": "2026-07-01"
  }

GET /api/launcher/history
→ [{"version":"0.3.1","patch_notes":"..."}, ...]
```

## Patch package format

```
0.3.1.zip
  ├─ manifest.json         checksums for all changed files
  ├─ frontend/             updated browser client files
  ├─ assets/textures/      new/changed texture assets
  └─ CHANGELOG.md          human-readable change notes
```

The launcher:
1. Downloads `{version}.zip` to a temp directory.
2. Verifies SHA256 against `checksum` from the version endpoint.
3. Reads `manifest.json` to see which files changed.
4. Backs up the current version.
5. Applies changed files.
6. Relaunches.

## Rollback

If a patch fails to apply, the launcher restores from backup and logs the error.
The previous version's `version` file is restored so the next launch re-downloads.

## Asset sync

Large binary assets (textures, sounds) are distributed separately from the code
patch. See [`docs/asset_distribution.md`](asset_distribution.md).

## On shared hosting (Afrihost)

The server-side patching logic is minimal:
- A static JSON file at `/api/launcher/version` (or a tiny PHP endpoint) returns version info.
- Patch ZIPs are served as static files from a CDN or the web server's `downloads/` directory.
- No background process or WebSocket is needed for patch delivery.
