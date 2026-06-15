# Build Queue Database Schema

**Migration:** `database/migrations/v12_build_queue.sql`  
**Phase:** 6.35

---

## Tables

### `build_agents`

Registered build machines. Each has a unique hashed API key.

| Column | Type | Notes |
|---|---|---|
| `id` | INT PK | Auto-increment |
| `name` | VARCHAR(100) | Display name (e.g. "Windows Build Agent") |
| `api_key_hash` | VARCHAR(64) UNIQUE | SHA-256 of raw key — raw key never stored |
| `platform` | VARCHAR(32) | `windows`, `linux`, `macos` |
| `is_active` | TINYINT(1) | 0 = revoked |
| `last_seen_at` | DATETIME | Updated on each API call |
| `total_jobs` | INT | Lifetime job count |
| `success_jobs` | INT | Successful completions |
| `registered_by` | INT FK | `accounts.id` of admin who registered |
| `created_at` | DATETIME | — |

### `build_jobs`

One row per queued or completed build job.

| Column | Type | Notes |
|---|---|---|
| `id` | INT PK | — |
| `version_string` | VARCHAR(32) | Semver, e.g. `0.2.0` |
| `release_type` | ENUM | `alpha`, `beta`, `rc`, `stable` |
| `targets` | JSON | e.g. `["nsis","portable"]` |
| `status` | ENUM | `queued`, `claimed`, `building`, `uploading`, `completed`, `failed`, `cancelled` |
| `agent_id` | INT FK | `build_agents.id` — set when claimed |
| `queued_by` | INT FK | `accounts.id` of admin who queued |
| `queued_at` | DATETIME | — |
| `claimed_at` | DATETIME | — |
| `started_at` | DATETIME | — |
| `completed_at` | DATETIME | — |
| `error_message` | TEXT | Set on failure |
| `patch_notes` | TEXT | Optional — copied to release |
| `is_mandatory` | TINYINT(1) | Whether this update is forced |

**Atomic claim pattern:**
```sql
UPDATE build_jobs SET status='claimed', agent_id=?, claimed_at=NOW()
WHERE id=? AND status='queued'
```
`rowCount() === 0` means another agent won the race.

### `build_artifacts`

Files produced by a build job.

| Column | Type | Notes |
|---|---|---|
| `id` | INT PK | — |
| `job_id` | INT FK | `build_jobs.id` |
| `artifact_type` | ENUM | `installer`, `portable`, `manifest`, `msi`, `debug_symbols` |
| `filename` | VARCHAR(255) | Original filename |
| `file_path` | VARCHAR(1024) | Server-relative or absolute path |
| `file_size` | BIGINT | Bytes |
| `checksum_sha256` | VARCHAR(64) | SHA-256 hex digest |
| `download_url` | VARCHAR(1024) | Public URL (set after upload) |
| `created_at` | DATETIME | — |

### `build_logs`

Streaming log lines from the build process.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT PK | — |
| `job_id` | INT FK | `build_jobs.id` |
| `log_level` | ENUM | `info`, `warning`, `error`, `debug` |
| `message` | TEXT | Log line |
| `logged_at` | DATETIME(3) | Millisecond precision |

### `build_history`

Denormalized summary row written when job completes. Survives job cleanup.

| Column | Type | Notes |
|---|---|---|
| `id` | INT PK | — |
| `job_id` | INT FK | — |
| `version_string` | VARCHAR(32) | — |
| `agent_id` | INT FK | — |
| `agent_name` | VARCHAR(100) | Snapshot at completion time |
| `status` | VARCHAR(32) | `completed` or `failed` |
| `duration_seconds` | INT | `completed_at - started_at` |
| `artifact_count` | INT | — |
| `total_size` | BIGINT | Sum of all artifact sizes |
| `completed_at` | DATETIME | — |

### `password_reset_tokens`

Single-use tokens for password recovery.

| Column | Type | Notes |
|---|---|---|
| `id` | INT PK | — |
| `account_id` | INT FK | `accounts.id` |
| `token` | VARCHAR(128) | `bin2hex(random_bytes(32))` — 64 hex chars |
| `expires_at` | DATETIME | 1 hour from creation |
| `used` | TINYINT(1) | 0 = available, 1 = consumed |
| `created_at` | DATETIME | — |

---

## `launcher_releases` Additions

Added columns via `ALTER TABLE` in `v12_build_queue.sql`:

| Column | Notes |
|---|---|
| `build_job_id` | FK to `build_jobs.id` — links release to originating build |
| `portable_url` | Public URL of portable ZIP |
| `portable_checksum` | SHA-256 of portable ZIP |
| `portable_size` | Bytes |
| `manifest_url` | URL of `manifest.json` produced by this build |
| `release_metadata` | JSON for future extensibility |

---

## Status Transitions

```
queued → claimed → building → uploading → completed
                                        ↘ failed → (retry → queued)
queued → cancelled
claimed → cancelled
building → cancelled
```

Admin can cancel any job in `queued`, `claimed`, or `building` status.  
Failed jobs can be retried — a new `queued` job is created with the same parameters.
