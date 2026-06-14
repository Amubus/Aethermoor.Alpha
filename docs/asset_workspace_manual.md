# Asset Workspace Manual

## Overview

The Admin Asset Workspace is the editorial hub for reviewing, approving, publishing, and managing all generated visual assets. It mirrors the Phase 4 AI Workspace but is dedicated to image assets.

## Workspace Endpoints

All endpoints require `admin_level >= 2`.

---

### Status Overview

```
GET /api/admin/assets/workspace/overview
```

Returns per-asset-type counts by workflow status: `generated`, `reviewed`, `approved`, `published`, `archived`, `rejected`.

```json
{
  "ok": true,
  "data": {
    "overview": {
      "sprite":    {"generated": 3, "published": 12},
      "portrait":  {"generated": 1, "reviewed": 1},
      "item_icon": {"published": 24},
      ...
    }
  }
}
```

---

### Generation Queues

```
GET /api/admin/assets/workspace/queues?asset_type=sprite
```

Returns the three active queues (generated/reviewed/approved) for a given asset type. Useful for queue-based review UIs.

```json
{
  "ok": true,
  "data": {
    "queues": {
      "generated": [...],
      "reviewed":  [...],
      "approved":  [...]
    }
  }
}
```

---

### Search

```
GET /api/admin/assets/workspace/search?q=Warrior&asset_type=sprite&limit=50
```

Full-text search across `title`, `content_key`, `asset_type`. `asset_type` is optional.

---

### Version History

```
GET /api/admin/assets/workspace/history?asset_type=sprite&content_key=sprite_warrior_idle_south
```

Returns all drafts for a `content_key` in descending version order, including rejected/archived versions. Use this for the version viewer.

---

### Side-by-Side Comparison

```
GET /api/admin/assets/workspace/compare?a={draftIdA}&b={draftIdB}
```

Returns full draft records for two drafts simultaneously. Use in comparison UI to show old vs new versions.

---

### Usage Summary

```
GET /api/admin/assets/workspace/usage?days=30
```

Returns provider usage: request counts, success/failure rates, cost estimates. Per-provider and aggregate totals.

---

## Workflow Action Endpoints

### Review

```
POST /api/admin/assets/drafts/{id}/review
{"notes": "Looks accurate to the warrior class design."}
```

Transitions `generated → reviewed`. Records reviewer and timestamp.

### Approve

```
POST /api/admin/assets/drafts/{id}/approve
```

Transitions `reviewed → approved`. The asset is ready for publication.

### Reject

```
POST /api/admin/assets/drafts/{id}/reject
{"reason": "Proportions are off, please regenerate."}
```

Valid from `generated`, `reviewed`, or `approved`. Deletes the staging file. Requires a reason.

### Publish

```
POST /api/admin/assets/drafts/{id}/publish
{"content_key": "sprite_warrior_idle_south"}
```

Transitions `approved → published`:
1. Copies file from staging to `world_data/assets/`
2. Updates `asset_manifest` table
3. Rebuilds `world_data/assets/manifest.json`

If `content_key` was already set at generation time, omit it from the body.

### Archive

```
POST /api/admin/assets/drafts/{id}/archive
```

Transitions `published → archived`. Does not remove files.

### Rollback

```
POST /api/admin/assets/rollback
{"asset_type": "sprite", "content_key": "sprite_warrior_idle_south"}
```

Rolls back to the previous published version:
1. Deactivates current manifest entry
2. Re-publishes the previous version's file
3. Rebuilds manifest

Requires at least 2 published versions for the given `content_key`.

---

## Draft Browse Endpoints

### List Drafts

```
GET /api/admin/assets/drafts?asset_type=sprite&status=published&limit=50&offset=0
```

### Get Draft by ID

```
GET /api/admin/assets/drafts/{id}
```

### Get Draft by Key

```
GET /api/admin/assets/drafts/by-key/{draftKey}
```

---

## Manifest Endpoints

### Manifest Summary

```
GET /api/admin/assets/manifest
GET /api/assets/manifest          (public, no auth — for launcher)
```

Returns the current manifest version, generation timestamp, and per-type asset counts.

### Active Assets

```
GET /api/admin/assets/active?asset_type=sprite
```

Returns all currently active (published) manifest entries for a type.

### Package Patch

```
POST /api/admin/assets/package-patch
{"version": "v1.2.0"}
```

Copies all published assets and `manifest.json` into `world_data/patches/v1.2.0/`. Returns file count. Use this to prepare a distributable patch package for the launcher.

---

## Provider Management

```
GET /api/admin/assets/providers
GET /api/admin/assets/providers/{key}/health
POST /api/admin/assets/providers/health           — check all
PUT /api/admin/assets/providers/{key}/enabled     — requires admin_level 3
GET /api/admin/assets/providers/{key}/usage?days=7
```

---

## Typical Workflow

1. Admin triggers generation via one of the 7 generator endpoints
2. Workspace shows the new draft in the **Generated** queue
3. Reviewer views the image, adds notes: `POST /review`
4. Reviewer or senior admin approves: `POST /approve`
5. Publishing admin clicks Publish: `POST /publish` (+ content_key if not set)
6. Game client and launcher receive updated `manifest.json`

For bad results: reject at any stage, regenerate, repeat.
