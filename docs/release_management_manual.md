# Release Management Manual

**Phase:** 6.35  
**Audience:** Admin / Release Manager

---

## Release Lifecycle

```
DRAFT → QUEUED → BUILDING → COMPLETED → PUBLISHED
                           ↘ FAILED → (retry)
```

A "release" is a row in `launcher_releases`. It is created by `BuildQueueService::publishJobAsRelease()` when an admin publishes a completed build job.

---

## Release Types

| Type | Audience | Notes |
|---|---|---|
| `alpha` | Internal testers | May reset character data. Expect bugs. |
| `beta` | Wider testers | No data wipes. Near-feature-complete. |
| `rc` | Pre-launch | Release candidate. No new features. |
| `stable` | Public | Production release. |

---

## Creating a Release

### Via Admin Panel
1. Admin Panel → Releases → Build Management
2. Click **Queue Build**
3. Set version, type, patch notes, mandatory flag
4. Wait for build agent to complete
5. Click **Publish**

### Via API (scripted)

**Queue:**
```bash
POST /api/admin/builds
{ "version_string": "0.3.0", "release_type": "alpha", "targets": ["nsis","portable"], "patch_notes": "..." }
```

**Publish:**
```bash
POST /api/admin/builds/{job_id}/publish
```

---

## Mandatory Updates

Setting `is_mandatory: true` on a release means the launcher **cannot skip it**. When the launcher checks `/api/launcher/version` and gets `is_mandatory: true`, it shows a forced-update dialog and blocks gameplay until updated.

Use for:
- Schema-breaking backend changes
- Security patches
- Content resets (alpha wipes)

---

## Version Numbering

Follow semver: `MAJOR.MINOR.PATCH`

| Bump | When |
|---|---|
| PATCH | Bug fixes only |
| MINOR | New content, new features, balance changes |
| MAJOR | Breaking changes, major expansions, act releases |

Alpha versions stay in `0.x.x`. Beta starts at `0.9.0`. Release at `1.0.0`.

---

## Patch Notes Format

Patch notes are stored as plain text in `launcher_releases.patch_notes`. They are displayed:
- On the download page (`download.html`)
- In the launcher main screen
- In the admin release list

Recommended format:
```
- Fixed crash when opening inventory with >40 items
- Balanced wolf pack HP (was 450, now 320)
- Added Ashwood Cemetery zone (Lv 12-15)
- New skill: Bone Spear (Necromancer, Lv 10)
```

---

## Rollback

There is no automatic rollback. To revert to a previous version:

1. The previous version's row in `launcher_releases` must still be `is_published = 1`
2. Temporarily set the new broken release to `is_published = 0` via direct DB query:
   ```sql
   UPDATE launcher_releases SET is_published = 0 WHERE version_string = '0.3.0';
   ```
3. The API will return the previous published version

Clients that already updated cannot be downgraded automatically. For alpha, this is acceptable — announce the rollback via the news system.

---

## Storage Cleanup

Old release files accumulate in `downloads/Aethermoor/{version}/`. Recommendation:
- Keep the 3 most recent published releases on disk
- Archive older releases to cold storage
- Update `download_url` in `launcher_releases` to `null` if the file is removed

---

## News Integration

When publishing a release, create a matching news post:

```bash
POST /api/admin/news
{
  "title": "Version 0.3.0 Released",
  "category": "update",
  "body": "...",
  "pinned": false
}
```

This appears on `news.html` and in the launcher news feed.
