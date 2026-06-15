# Release Pipeline Implementation Report — Phase 6.35

**Date:** 2026-06-15  
**Phase:** 6.35 — Launcher Recovery, Build Automation, Distribution & Alpha Deployment

---

## Overview

Phase 6.35 implemented a complete end-to-end release pipeline. The server is a pure control plane and download host. All compilation happens on a local Windows machine running the Python build agent.

---

## Systems Implemented

### Database Layer

**Migration:** `database/migrations/v12_build_queue.sql`

| Table | Purpose |
|---|---|
| `build_agents` | Registered build machines with hashed API keys |
| `build_jobs` | Queue of build requests |
| `build_artifacts` | Files produced by each job |
| `build_logs` | Streaming log output from agent |
| `build_history` | Denormalized completion summary |
| `password_reset_tokens` | Single-use 1-hour tokens for password recovery |

`launcher_releases` extended with `portable_url`, `portable_checksum`, `portable_size`, `manifest_url`, `build_job_id`, `release_metadata`.

### Server-Side PHP

| File | Purpose |
|---|---|
| `backend_php/src/Controllers/BuildQueueController.php` | Admin API: queue, cancel, retry, publish, list builds; register/revoke agents |
| `backend_php/src/Controllers/BuildAgentApiController.php` | Agent API: auth, poll jobs, claim, start, log, artifact, complete |
| `backend_php/src/Services/BuildQueueService.php` | Business logic: job creation, publishing job as release |
| `backend_php/src/Controllers/LauncherApiController.php` | Extended: `versionCheck()` now returns portable fields, works without `?current=` param |

All routes registered in `backend_php/routes.php`.

### Local Build Agent (Python)

| File | Purpose |
|---|---|
| `build_agent/config.py` | Env var configuration with defaults |
| `build_agent/builder.py` | `run_build()`: npm install → tauri build → collect artifacts → zip portable → manifest → checksums |
| `build_agent/uploader.py` | `AgentClient` HTTP wrapper for all agent API calls; optional SFTP upload |
| `build_agent/agent.py` | CLI daemon: `--daemon`, `--once`, `--verify` |
| `build_agent/requirements.txt` | `requests>=2.31.0`, `paramiko>=3.0.0` |
| `build_agent/install.bat` | Windows setup wizard |

---

## Security Design

| Concern | Solution |
|---|---|
| Agent key storage | SHA-256 hash in DB only; raw key shown once at registration |
| Key rotation | Admin Panel → rotate; agent updates `.env` |
| Key revocation | Sets `is_active = 0`; immediate effect on next API call |
| Multi-agent race | Atomic `UPDATE WHERE status='queued'` prevents double-claim |
| Agent vs Admin auth | Separate mechanisms: `X-Agent-Key` header vs JWT Bearer token |
| Secrets in repo | `.env` in `.gitignore`; no credentials in committed code |

---

## Route Summary

### Admin Build Routes (Bearer JWT, `admin_level >= 2`)
```
GET    /api/admin/builds                 List jobs
POST   /api/admin/builds                 Queue new build
GET    /api/admin/builds/{id}            Job detail + logs
POST   /api/admin/builds/{id}/cancel     Cancel job
POST   /api/admin/builds/{id}/retry      Retry failed job
POST   /api/admin/builds/{id}/publish    Publish as release
GET    /api/admin/agents                 List agents
POST   /api/admin/agents                 Register agent (level 3)
DELETE /api/admin/agents/{id}/revoke     Revoke agent (level 3)
POST   /api/admin/agents/{id}/rotate     Rotate key (level 3)
GET    /api/admin/builds/{id}/artifacts  List artifacts for job
```

### Agent API Routes (`X-Agent-Key` header)
```
POST   /api/agent/auth                   Verify key
GET    /api/agent/jobs/next              Poll for next job
POST   /api/agent/jobs/{id}/claim        Claim job
POST   /api/agent/jobs/{id}/start        Mark as building
POST   /api/agent/jobs/{id}/log          Append log lines
POST   /api/agent/jobs/{id}/artifact     Register artifact
POST   /api/agent/jobs/{id}/complete     Mark complete
```

---

## Shared Hosting Compatibility

| Concern | Solution |
|---|---|
| No PHP CLI | Python agent runs on local machine, not server |
| No SSH | SFTP for file upload only (passive mode) |
| No GitHub Actions | No CI/CD on server; local agent is the CI |
| No long-running processes | Server is stateless PHP; agent runs locally |
| No compiler (Rust/Node) | All compilation on local Windows machine |

---

## What Is Not Yet Done

| Item | Status | Notes |
|---|---|---|
| Admin panel HTML/JS for build management | Pending | API exists; UI wiring needed |
| SFTP credential configuration | Pending | Add to build agent `.env` |
| First successful build run | Pending | Requires agent setup on dev machine |
| Code signing (Authenticode) | Not planned for alpha | SmartScreen warning acceptable in alpha |
| macOS/Linux builds | Not planned | Windows agent only for now |
| Auto-update test (launcher → server) | Pending | Requires two sequential published releases |
