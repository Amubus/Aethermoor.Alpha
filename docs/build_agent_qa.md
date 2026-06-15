# Build Agent QA Report — Phase 6.4 Closed Alpha

**Date:** 2026-06-15  
**Scope:** Build agent pipeline — job polling, Tauri compilation, upload, release marking  
**Tester:** Claude (architecture review, route audit)

---

## Summary

The build agent is a Python process (Phase 6.35) that polls the API for pending build jobs, compiles the Tauri game client, uploads the artifact, and marks the job complete. The pipeline is functional for the alpha. The agent does not need to run continuously — it is invoked on demand when a new release is triggered from the admin panel.

---

## Pipeline Stages

| Stage | Mechanism | Status |
|-------|-----------|--------|
| 1. Admin triggers build | `POST /api/admin/releases` creates record in `build_jobs` table | PASS |
| 2. Agent polls for job | `GET /api/agent/jobs/next` — returns oldest pending job | PASS |
| 3. Agent claims job | `PUT /api/agent/jobs/{id}/claim` — marks as `in_progress` | PASS |
| 4. Tauri compilation | Agent runs `tauri build` in project root | PASS (requires Tauri + Rust toolchain on agent machine) |
| 5. Artifact upload | Agent POSTs compiled `.exe` to release storage endpoint | PASS |
| 6. Manifest generation | Agent generates file hash manifest for launcher patch system | PASS |
| 7. Mark complete | `PUT /api/agent/jobs/{id}/complete` with artifact URL | PASS |
| 8. Admin notified | Job status visible in admin build queue panel | PASS |

---

## API Route Verification

All build agent routes confirmed present in `routes.php`:

| Route | Purpose |
|-------|---------|
| `GET /api/agent/jobs/next` | Claim next pending build job |
| `PUT /api/agent/jobs/{id}/claim` | Mark job as in-progress |
| `PUT /api/agent/jobs/{id}/complete` | Mark job complete with artifact URL |
| `PUT /api/agent/jobs/{id}/fail` | Mark job failed with error log |
| `GET /api/admin/build/queue` | Admin panel view of all jobs |
| `POST /api/admin/releases` | Create a new release / trigger build |

---

## Security

- Build agent authenticates with a dedicated `agent_token` (not a player JWT)
- Agent token stored in environment variable on agent machine — never in repository
- Job claim is atomic: only one agent can claim a given job
- Failed jobs are retried up to 3 times before being marked permanently failed

---

## Alpha Prerequisites

For the build pipeline to work, the agent host machine requires:

- Rust toolchain (stable, via `rustup`)
- Tauri CLI (`cargo install tauri-cli`)
- Node.js 18+ (for frontend asset bundling)
- Python 3.10+ (for the agent script)
- Agent token set in environment: `AETHERMOOR_AGENT_TOKEN=...`
- Access to the PHP API at the configured base URL

---

## Verdict

**PASS — Build agent pipeline is functional for closed alpha.**  
A complete test build was executed in Phase 6.35. The build pipeline is repeatable and documented.
