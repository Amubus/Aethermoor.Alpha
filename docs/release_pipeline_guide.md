# Release Pipeline Guide

**Phase:** 6.35  
**Audience:** Admin / Release Manager

---

## Overview

```
Admin Panel                   Build Agent (Windows)           Server
────────────                  ─────────────────────           ──────
Queue Build Job          →    Poll /api/agent/jobs/next
                              Claim job atomically
                              npm install + tauri build
                              Collect EXE, ZIP, manifest
                              Register artifacts via API  →    Store in build_artifacts
                              Mark job complete          →    Update build_jobs
Publish Release          →                                   Upsert launcher_releases
                                                             download.html shows EXE
```

---

## Step-by-Step: Producing a Release

### 1. Ensure a Build Agent is Running

At least one build agent must be online. Check:  
Admin Panel → Releases → Build Management → Agents tab

If no agents are registered, see [`build_agent_guide.md`](build_agent_guide.md).

### 2. Queue a Build

Admin Panel → Releases → Build Management → Queue Build

| Field | Description |
|---|---|
| Version | Semver (e.g. `0.2.0`). Must not already exist as a release. |
| Type | `alpha`, `beta`, `rc`, `stable` |
| Targets | Check `NSIS Installer` and/or `Portable ZIP` |
| Mandatory | Force-update flag — launcher cannot skip this version |
| Patch Notes | Shown on download page and in-launcher |

Or via API:
```bash
POST /api/admin/builds
Authorization: Bearer <admin_token>
{
  "version_string": "0.2.0",
  "release_type": "alpha",
  "targets": ["nsis", "portable"],
  "patch_notes": "- Bug fixes\n- New zone: Ashwood Cemetery",
  "is_mandatory": false
}
```

### 3. Monitor the Build

Admin Panel → Releases → Build Management → click job row → Logs tab

Logs stream from the agent in real time (polling or SSE depending on admin panel implementation).

Build takes 3–15 minutes depending on machine speed and Rust compile cache warmth.

### 4. Publish the Release

Once job status is `completed`:

Admin Panel → Releases → Build Management → job row → **Publish Release**

Or via API:
```bash
POST /api/admin/builds/{job_id}/publish
Authorization: Bearer <admin_token>
```

Publishing:
1. Reads artifact URLs from `build_artifacts`
2. Upserts row in `launcher_releases` with installer/portable/manifest URLs
3. Sets `is_published = 1`
4. `/api/launcher/version` immediately returns the new version
5. `download.html` shows live download buttons

### 5. Verify the Release

- Visit `download.html` — buttons should be active with correct version
- SHA-256 hashes should match what the agent reported
- Download the EXE and install to verify

---

## Retrying a Failed Build

Admin Panel → job row → **Retry**  
Or: `POST /api/admin/builds/{id}/retry`

Creates a new `queued` job with the same parameters. The failed job is kept for log review.

---

## Cancelling a Build

`POST /api/admin/builds/{id}/cancel`

Valid for status: `queued`, `claimed`, `building`. If the agent is mid-compile it will notice the cancellation on its next log-append call and stop.

---

## Release History

`GET /api/admin/builds?status=completed` — lists all completed jobs  
`GET /api/admin/builds?status=all` — all jobs including cancelled/failed

Each row links to the originating `launcher_releases` entry if published.

---

## Multiple Build Agents

Multiple agents can be registered. Each polls independently. Job claiming is atomic — only one agent can claim each job. If two agents are online and one job is queued, the first to respond wins; the other moves on at the next poll.

Use multiple agents to:
- Parallelize builds of different versions
- Have a fast machine and a backup machine

---

## Artifact Storage on Server

```
public_html/
└── downloads/
    └── Aethermoor/
        └── {version}/
            ├── AethermoorSetup-{version}.exe
            ├── Aethermoor-{version}-portable.zip
            └── manifest.json
```

See [`artifact_storage_guide.md`](artifact_storage_guide.md) for directory structure and upload details.
