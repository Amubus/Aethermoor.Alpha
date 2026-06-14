# Client Content Distribution

## Overview

Published AI-generated content is distributed to game clients through the same versioning and patch system used for all game content. No special handling is needed for AI-generated vs. hand-authored content once it is published.

## Content Flow

```
AI Draft → Approved → Published → live DB table → API endpoint → Game client
```

Once content is published to a live table (npc_templates, quests, item_templates, skill_templates, lore_entries), it becomes immediately available via the Content API:

```
GET /api/content/npcs
GET /api/content/quests
GET /api/content/items
GET /api/content/skills
GET /api/content/lore
```

These endpoints serve only published, active content.

## Client Manifest Integration

When the patcher bundles a new client version, it includes:
1. A content manifest listing all content keys and their version checksums
2. The actual content data (can be bundled as JSON or fetched live from the API at startup)

AI-published content is included in the manifest automatically because it lives in the same tables as hand-authored content.

## Versioning

Content updates do not require a new client binary. The client can sync content from the API on login. The versioning flow:

1. Admin publishes new content
2. Server-side content version is incremented in `client_versions`
3. At next login, client checks `GET /api/content/version`
4. If version has changed, client fetches updated content sets
5. Content is cached locally until the next version change

## Rollback

Content rollback has two levels:

**Draft rollback** (Phase 4): Re-generates from the same inputs to produce a new draft for review. The original published content is unaffected until the new draft is approved and re-published.

**Live content rollback**: To revert a published piece of content, either:
- Set the content record to inactive/archived directly in the DB
- Publish a previous draft version (which replaces the live record)
- Use the existing content version rollback mechanism in the admin panel

## Lore Content

Lore entries (`lore_entries` table) are served via:
```
GET /api/content/lore              — list, filter by type/region
GET /api/content/lore/{lore_key}   — single entry
```

Only entries with `status = 'published'` are returned. The admin builder can set entries to draft status to temporarily hide published lore without deleting it.

## Patch Packaging

For the downloadable Windows client, the patcher includes:
1. Game binary updates (when the binary changes)
2. Content patches (JSON bundles of changed content)
3. Asset updates (when Phase 5 generates new sprites/artwork)

Content patches are diff-based: only new or changed content since the last patch version is included. The `published_at` timestamp on each record serves as the change marker.

## Offline / Cached Content

The Windows client caches content locally so the game can launch in offline mode (solo play). On reconnect, the client syncs any content changes that occurred since the last session. The sync process:
1. `GET /api/content/version` — check if version changed
2. If changed: fetch changed content types individually
3. Merge into local cache
4. Apply any removed/archived content

AI-generated content that is later archived (e.g. a retracted lore piece) should be flagged in the manifest so clients know to remove it from cache on the next sync.
