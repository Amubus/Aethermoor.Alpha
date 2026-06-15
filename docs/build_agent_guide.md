# Build Agent Setup Guide

**Phase:** 6.35  
**Audience:** Developer running the Windows build machine

---

## Overview

The build agent is a Python daemon that runs on a Windows machine with Rust, Node.js, and Cargo installed. It polls the Aethermoor server for queued build jobs, compiles the Tauri launcher, and uploads artifacts.

The server (shared hosting) cannot compile Rust. The local machine is the only compiler.

---

## Prerequisites

| Tool | Minimum Version | Install |
|---|---|---|
| Python | 3.8+ | https://python.org |
| Rust + Cargo | Latest stable | https://rustup.rs |
| Node.js | 18 LTS+ | https://nodejs.org |
| Tauri CLI | via npm | `npm install -g @tauri-apps/cli` |

After installing Rust: `rustup target add x86_64-pc-windows-msvc`

---

## Installation

```bat
cd build_agent
install.bat
```

The installer will:
1. Check Python, Rust, Node.js are available
2. Install Python dependencies (`requests`, `paramiko`)
3. Prompt for your Agent API key and server URL
4. Write `.env` file
5. Run `--verify` to test connectivity

**Get an API key from:**  
Admin Panel → Releases → Build Management → Agents → Register New Agent

The key is shown **once only**. If lost, rotate it from the admin panel.

---

## Running the Agent

```bat
# Continuous daemon mode (recommended)
python agent.py --daemon

# Process one job and exit
python agent.py --once

# Test connectivity only
python agent.py --verify
```

In daemon mode the agent polls every 60 seconds for new jobs. Leave it running while submitting builds from the admin panel.

---

## Environment Variables (`.env`)

| Variable | Description | Default |
|---|---|---|
| `AM_AGENT_KEY` | API key (required) | — |
| `AM_SERVER_URL` | Server base URL | `https://aethermoor.tech` |
| `AM_AGENT_NAME` | Display name in admin panel | `Windows Build Agent` |
| `AM_PROJECT_ROOT` | Path to `launcher/` parent | auto-detected |
| `AM_POLL_INTERVAL` | Seconds between polls | `60` |
| `AM_LOG_LEVEL` | `DEBUG`, `INFO`, `WARNING` | `INFO` |

---

## Build Process (per job)

1. **Claim** — Agent atomically claims job (`UPDATE WHERE status='queued'`). Only one agent wins.
2. **npm install** — Installs frontend dependencies in `launcher/`
3. **tauri build** — Compiles Rust + bundles frontend (`npm run tauri build`)
4. **Collect artifacts** — Finds `.exe`, `.msi` from `src-tauri/target/release/bundle/`
5. **Portable ZIP** — Zips portable build into `Aethermoor-{version}-portable.zip`
6. **Manifest** — Generates `manifest.json` with file list + SHA-256 hashes
7. **Register artifacts** — POSTs each artifact metadata to server
8. **Complete** — Marks job complete; admin can now publish as a release

---

## API Endpoints Used by Agent

All calls include `X-Agent-Key: <raw_key>` header. Server hashes it and looks up the agent.

| Endpoint | Purpose |
|---|---|
| `POST /api/agent/auth` | Verify key, return agent info |
| `GET /api/agent/jobs/next` | Poll for next queued job |
| `POST /api/agent/jobs/{id}/claim` | Atomically claim job |
| `POST /api/agent/jobs/{id}/start` | Mark job as building |
| `POST /api/agent/jobs/{id}/log` | Append log lines |
| `POST /api/agent/jobs/{id}/artifact` | Register completed artifact |
| `POST /api/agent/jobs/{id}/complete` | Mark job done |

---

## Security

- The raw API key is **never stored on the server**. Only SHA-256 hash is stored.
- Keys can be rotated (Admin Panel → Agents → Rotate Key) without reinstalling the agent — just update `AM_AGENT_KEY` in `.env`.
- Keys can be revoked immediately (Admin Panel → Agents → Revoke) to disconnect a compromised machine.
- Each agent has its own key — multiple build machines can be registered independently.
- Never commit `.env` to the repository.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `401 Unauthorized` on verify | Wrong key or revoked | Re-register from admin panel |
| Job not picked up | Status is not `queued` | Check admin panel for status |
| Build fails on `cargo build` | Missing Rust target | `rustup target add x86_64-pc-windows-msvc` |
| Build fails on `npm install` | No Node/npm | Install Node.js LTS |
| Upload timeout | Large artifact | Increase `requests` timeout in `uploader.py` |
| Two agents raced, one idle | Normal — atomic claim prevents double-build | No action needed |
