# Client Publishing Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The Client Publishing Pipeline manages versioned game client releases. Administrators create version entries, generate asset manifests, write patch notes, and publish releases. The launcher uses a public endpoint to check for updates before the player logs in.

All admin endpoints require `admin_level >= 2`. The public launcher endpoint requires no auth.

---

## Concepts

**Version string** — Semantic version: `MAJOR.MINOR.PATCH` (e.g. `0.3.1`).

**Version type** — `major`, `minor`, or `patch`.

**Manifest** — Auto-generated JSON listing every frontend asset file with its SHA-256 checksum and file size. The client uses this to determine which files need downloading.

**Patch notes** — Markdown text describing what changed in this release.

**Assets** — Optional list of files to include in the release beyond the auto-scanned manifest.

---

## Endpoints

### Admin Endpoints (require `admin_level >= 2`)

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/publishing/versions` | List all versions |
| POST | `/api/admin/publishing/versions` | Create version |
| GET | `/api/admin/publishing/versions/{id}` | Get version detail |
| PUT | `/api/admin/publishing/versions/{id}` | Update version |
| POST | `/api/admin/publishing/versions/{id}/publish` | Publish version |
| DELETE | `/api/admin/publishing/versions/{id}` | Delete version (draft only) |
| GET | `/api/admin/publishing/versions/{id}/manifest` | Generate/view manifest |
| GET | `/api/admin/publishing/versions/{id}/patch-notes` | Get patch notes |
| PUT | `/api/admin/publishing/versions/{id}/patch-notes` | Set patch notes |
| PUT | `/api/admin/publishing/versions/{id}/assets` | Set asset list |

### Public Endpoint (no auth required)

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/publishing/latest` | Latest published version (for launcher) |

---

## Release Workflow

### Step 1 — Create Version

```json
POST /api/admin/publishing/versions
{
  "version": "0.3.1",
  "version_type": "patch"
}
```

The response includes the version `id` for subsequent calls.

### Step 2 — Write Patch Notes

```json
PUT /api/admin/publishing/versions/{id}/patch-notes
{
  "markdown": "# 0.3.1\n\n## Fixes\n- Forest Troll now drops loot correctly\n- Fixed Zone loading stall on slow connections\n\n## Balance\n- Whirlwind Strike mana cost reduced to 25"
}
```

### Step 3 — Generate Manifest

Generate the asset manifest (scans `frontend/assets/` with SHA-256 checksums):

```
GET /api/admin/publishing/versions/{id}/manifest
```

The manifest is generated on demand and also stored in the version record when publishing.

### Step 4 — (Optional) Set Additional Assets

If you have specific files to include beyond the auto-scanned assets:

```json
PUT /api/admin/publishing/versions/{id}/assets
{
  "assets": [
    { "path": "launcher/launcher_config.json", "sha256": "abc123...", "size": 1024 }
  ]
}
```

### Step 5 — Publish

```json
POST /api/admin/publishing/versions/{id}/publish
{}
```

Publishing:
1. Validates the version exists and is in `draft` or `staging` status
2. Auto-generates the manifest if not already set
3. Records `published_at` timestamp
4. Makes the version available at `/api/publishing/latest`

---

## Launcher Integration

The launcher calls `/api/publishing/latest` before login to check whether an update is available.

### Response Format

```json
{
  "ok": true,
  "data": {
    "version": {
      "version_string": "0.3.1",
      "version_type": "patch",
      "published_at": "2026-07-01 14:32:00",
      "manifest": {
        "version": "0.3.1",
        "generated_at": "2026-07-01 14:30:00",
        "files": [
          {
            "path": "frontend/assets/game.js",
            "sha256": "e3b0c44298fc...",
            "size": 204800
          }
        ],
        "content_counts": {
          "monsters": 24,
          "items": 87,
          "skills": 32,
          "quests": 15,
          "npcs": 11
        }
      },
      "patch_notes_md": "# 0.3.1\n\n..."
    }
  }
}
```

The launcher compares `version_string` against the locally cached version. If different, it downloads only the files where the SHA-256 has changed.

---

## Listing Versions

```
GET /api/admin/publishing/versions?status=published&limit=10
```

Query parameters:
- `status` — filter by `draft`, `published`
- `limit` — max results (default 25, max 100)

---

## Deleting Versions

Only `draft` versions can be deleted. Published versions are permanent for audit trail purposes.

```
DELETE /api/admin/publishing/versions/{id}
```

---

## Manifest File Scanning

The manifest generator scans `frontend/assets/` recursively. It:
1. Walks all files with `RecursiveIteratorIterator`
2. Computes SHA-256 of each file
3. Records file size
4. Counts live published entities from DB for `content_counts`

The manifest is regenerated fresh each time the manifest endpoint is called.
