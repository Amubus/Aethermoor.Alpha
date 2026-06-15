#!/usr/bin/env python3
"""
Aethermoor Build Agent — Main Daemon
=====================================

Runs on the developer's Windows machine. Polls the server for build jobs,
compiles the Tauri launcher, uploads artifacts, and publishes results.

Usage:
    python agent.py              — run once (for testing)
    python agent.py --daemon     — run continuously, polls every 60s
    python agent.py --verify     — verify API key and exit

Requirements:
    pip install requests
    Optional: pip install paramiko  (for SFTP upload)
    Node.js + Rust + Cargo must be in PATH.

Configuration:
    Edit config.py or set environment variables (see config.py).
"""

import argparse
import json
import sys
import time
import traceback

import config
from builder import run_build
from uploader import AgentClient, try_sftp_upload


# ─── Global client ────────────────────────────────────────────────────────────

def make_client() -> AgentClient:
    if not config.AGENT_KEY:
        print("[ERROR] AM_AGENT_KEY environment variable not set.")
        print("  1. Go to Admin Panel → Builds → Agents → Register Agent")
        print("  2. Copy the API key and set: $env:AM_AGENT_KEY = 'bak_...'")
        sys.exit(1)
    return AgentClient(config.SERVER_URL, config.AGENT_KEY)


# ─── Core build cycle ─────────────────────────────────────────────────────────

def run_job(client: AgentClient, job: dict) -> None:
    job_id  = int(job["id"])
    version = job["version_string"]

    print(f"\n{'='*60}")
    print(f" Processing build job #{job_id} — v{version}")
    print(f"{'='*60}\n")

    # Claim the job atomically
    try:
        client.claim_job(job_id)
    except Exception as e:
        print(f"[WARN] Could not claim job {job_id}: {e}")
        return

    client.start_job(job_id)

    # ── Run the build ──────────────────────────────────────────────────────────
    pending_logs = []

    def log_fn(level, message):
        pending_logs.append({"level": level, "message": message})
        print(f"[{level.upper()}] {message}", flush=True)
        # Flush log buffer every N lines
        if len(pending_logs) >= config.LOG_CHUNK_SIZE:
            flush_logs(client, job_id, pending_logs)

    result = run_build(job, on_log=log_fn)

    # Flush remaining logs
    flush_logs(client, job_id, pending_logs)

    if not result.success:
        print(f"\n[ERROR] Build failed: {result.error}")
        client.complete_job(job_id, success=False, error_message=result.error)
        return

    # ── Register artifacts ────────────────────────────────────────────────────
    print(f"\n[INFO] Registering {len(result.artifacts)} artifact(s)…")
    for artifact in result.artifacts:
        try:
            # Attempt SFTP upload (optional)
            try_sftp_upload(artifact)
            # Register metadata on server
            client.register_artifact(job_id, artifact)
            print(f"[INFO] Registered: {artifact['filename']}")
        except Exception as e:
            print(f"[WARN] Failed to register {artifact['filename']}: {e}")

    # ── Mark complete ─────────────────────────────────────────────────────────
    client.complete_job(job_id, success=True)
    print(f"\n[OK] Job #{job_id} (v{version}) completed successfully!\n")


def flush_logs(client: AgentClient, job_id: int, pending: list) -> None:
    if pending:
        client.append_logs(job_id, list(pending))
        pending.clear()


# ─── Poll loop ────────────────────────────────────────────────────────────────

def poll_once(client: AgentClient) -> bool:
    """Poll for one job. Returns True if a job was processed."""
    try:
        job = client.get_next_job()
    except Exception as e:
        print(f"[WARN] Poll failed: {e}")
        return False

    if not job:
        return False

    try:
        run_job(client, job)
    except Exception as e:
        print(f"[ERROR] Unhandled exception in run_job: {e}")
        traceback.print_exc()
        try:
            client.complete_job(int(job["id"]), success=False,
                                error_message=f"Agent exception: {e}")
        except Exception:
            pass
    return True


def daemon_loop(client: AgentClient) -> None:
    print(f"[INFO] Daemon started. Polling every {config.POLL_INTERVAL_SEC}s.")
    print(f"[INFO] Server: {config.SERVER_URL}")
    print(f"[INFO] Agent:  {config.AGENT_NAME}")
    print("[INFO] Press Ctrl+C to stop.\n")

    while True:
        try:
            processed = poll_once(client)
            if not processed:
                print(f"[INFO] Queue empty. Sleeping {config.POLL_INTERVAL_SEC}s…", end="\r")
                time.sleep(config.POLL_INTERVAL_SEC)
            else:
                # Immediately check for another job
                time.sleep(2)
        except KeyboardInterrupt:
            print("\n[INFO] Agent stopped by user.")
            sys.exit(0)
        except Exception as e:
            print(f"[ERROR] Daemon error: {e}")
            traceback.print_exc()
            time.sleep(30)


# ─── CLI ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Aethermoor Build Agent")
    parser.add_argument("--daemon",  action="store_true", help="Run continuously")
    parser.add_argument("--verify",  action="store_true", help="Verify API key and exit")
    parser.add_argument("--once",    action="store_true", help="Process one job and exit")
    args = parser.parse_args()

    client = make_client()

    # ── Verify mode ───────────────────────────────────────────────────────────
    print(f"[INFO] Connecting to {config.SERVER_URL}…")
    try:
        info = client.verify_auth()
        data = info.get("data", {})
        print(f"[OK]   Authenticated as agent '{data.get('name')}' (id={data.get('agent_id')})")
    except Exception as e:
        print(f"[ERROR] Authentication failed: {e}")
        sys.exit(1)

    if args.verify:
        print("[OK]   Verification complete.")
        sys.exit(0)

    # ── Daemon / one-shot ─────────────────────────────────────────────────────
    if args.daemon:
        daemon_loop(client)
    else:
        # Default: run once (useful for scheduled tasks / testing)
        print("[INFO] Polling for next job…")
        processed = poll_once(client)
        if not processed:
            print("[INFO] No jobs in queue.")
        else:
            print("[INFO] Done.")


if __name__ == "__main__":
    main()
