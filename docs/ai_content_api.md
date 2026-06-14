# AI Content API Reference

All AI endpoints require `Authorization: Bearer {token}` with `admin_level >= 2` unless noted.

Rate limit: 20 requests per 60 seconds (the `ai` rate limit profile).

## Generation

### Generate Content
```
POST /api/admin/ai/generate/{type}
```
`type`: npc | quest | item | skill | lore

See individual generator manuals for input fields.

**Response 201:**
```json
{
  "ok": true,
  "data": {
    "draft": { ...full draft object... },
    "job":   { ...job summary... }
  }
}
```

**Response 502:** All providers failed (check `error.message` for last error).

---

## Draft Management

### List Drafts
```
GET /api/admin/ai/drafts
  ?content_type=npc         (optional)
  ?status=generated         (optional)
  ?limit=50                 (default 50, max 200)
  ?offset=0
```

### Get Draft
```
GET /api/admin/ai/drafts/{id}
```
Returns full draft with job provenance and audit trail.

### Edit Draft Data
```
PUT /api/admin/ai/drafts/{id}
Body: {field: value, ...}   (merged into draft_data)
```
Only available for drafts in `generated`, `reviewed`, or `approved` status.

### Mark Reviewed
```
POST /api/admin/ai/drafts/{id}/review
Body: {"notes": "optional review notes"}
```

### Approve
```
POST /api/admin/ai/drafts/{id}/approve
```
Draft must be in `reviewed` status.

### Reject
```
POST /api/admin/ai/drafts/{id}/reject
Body: {"reason": "reason for rejection"}
```
Available from `generated`, `reviewed`, or `approved` status.

### Publish
```
POST /api/admin/ai/drafts/{id}/publish
```
Draft must be in `approved` status. Writes to live table and sets status `published`.

### Archive
```
POST /api/admin/ai/drafts/{id}/archive
```
Available from any non-archived status.

### Rollback (Re-generate)
```
POST /api/admin/ai/drafts/{id}/rollback
Body: {"provider_key": "...", "model": "..."}   (optional overrides)
```
**Response 201:** New draft created from the same inputs.

### Version History
```
GET /api/admin/ai/history/{type}/{key}
```
Returns all draft versions for a published content item. `type` = npc/quest/item/skill/lore, `key` = content key.

---

## Provider Management

### List Providers
```
GET /api/admin/ai/providers
```

### Provider Health Check
```
GET /api/admin/ai/providers/{key}/health
```
Runs a live health check against the provider.

### Bulk Health Check
```
POST /api/admin/ai/providers/health/check-all
```
Runs health checks on all enabled providers.

### Enable / Disable Provider
```
PUT /api/admin/ai/providers/{key}/enabled
Body: {"enabled": true}
```
Requires `admin_level >= 3`.

### Usage Statistics
```
GET /api/admin/ai/providers/usage
  ?days=30          (default 30)
  ?provider_key=... (optional filter)
```

---

## Workspace

### Overview
```
GET /api/admin/ai/workspace
```

### Queue View
```
GET /api/admin/ai/workspace/queue/{status}
  ?content_type=...
  ?limit=50
```

### Compare Two Drafts
```
GET /api/admin/ai/workspace/compare?a={id}&b={id}
```
Both drafts must be the same content type.

### Generation History
```
GET /api/admin/ai/workspace/history
  ?limit=50
```

### Provider Dashboard
```
GET /api/admin/ai/workspace/providers
```

### Run QC Check
```
POST /api/admin/ai/workspace/qc
Body: {"content_type": "...", "data": {...}}
```

---

## Lore Builder (Manual Authoring)

```
GET    /api/admin/builder/lore
POST   /api/admin/builder/lore
GET    /api/admin/builder/lore/{key}
PUT    /api/admin/builder/lore/{key}
DELETE /api/admin/builder/lore/{key}
POST   /api/admin/builder/lore/{key}/publish
```

---

## Published Content (Client API)

These endpoints are read-only and available to authenticated players.

```
GET /api/content/lore
GET /api/content/lore/{key}
```

---

## Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| `generation_failed` | 502 | All providers failed |
| `rollback_failed` | 422 | Draft not found or rollback error |
| `operation_failed` | 422 | Workflow transition not allowed |
| `not_found` | 404 | Draft or provider not found |
| `validation_failed` | 422 | Required input fields missing |
| `duplicate_key` | 409 | Lore key already exists |
