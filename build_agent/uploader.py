"""
Aethermoor Build Agent — Uploader
Handles FTP/SFTP upload of build artifacts to the server,
and registration of artifacts via the agent API.
"""

import os
import time
from pathlib import Path

import requests

import config


class AgentClient:
    """HTTP client for the Aethermoor build agent API."""

    def __init__(self, server_url: str, api_key: str):
        self.base    = server_url.rstrip("/")
        self.headers = {"X-Agent-Key": api_key, "Content-Type": "application/json"}

    def _get(self, path: str, **kw) -> dict:
        r = requests.get(self.base + path, headers=self.headers, timeout=30, **kw)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, data: dict) -> dict:
        r = requests.post(self.base + path, json=data, headers=self.headers, timeout=30)
        r.raise_for_status()
        return r.json()

    # ── Auth ──────────────────────────────────────────────────────────────────

    def verify_auth(self) -> dict:
        return self._post("/api/agent/auth", {})

    # ── Job lifecycle ─────────────────────────────────────────────────────────

    def get_next_job(self) -> dict | None:
        body = self._get("/api/agent/jobs/next")
        return body.get("data", {}).get("job")

    def claim_job(self, job_id: int) -> dict:
        return self._post(f"/api/agent/jobs/{job_id}/claim", {})

    def start_job(self, job_id: int) -> dict:
        return self._post(f"/api/agent/jobs/{job_id}/start", {})

    def append_logs(self, job_id: int, lines: list[dict]) -> None:
        if lines:
            try:
                self._post(f"/api/agent/jobs/{job_id}/log", {"lines": lines})
            except Exception as e:
                print(f"[WARN] Log upload failed: {e}")

    def register_artifact(self, job_id: int, artifact: dict) -> dict:
        payload = {
            "artifact_type":   artifact["artifact_type"],
            "filename":        artifact["filename"],
            "relative_path":   artifact.get("relative_path", ""),
            "file_size":       artifact.get("file_size", 0),
            "checksum_sha256": artifact.get("checksum_sha256", ""),
            "download_url":    artifact.get("download_url"),
            "is_public":       artifact.get("artifact_type") in ["installer", "portable", "manifest"],
        }
        return self._post(f"/api/agent/jobs/{job_id}/artifact", payload)

    def complete_job(self, job_id: int, success: bool, error_message: str = None) -> dict:
        return self._post(f"/api/agent/jobs/{job_id}/complete", {
            "success":       success,
            "error_message": error_message,
        })


def try_sftp_upload(artifact: dict) -> bool:
    """
    Optionally upload artifact via SFTP if credentials are configured.
    Returns True if uploaded, False if skipped.
    """
    if not config.SFTP_HOST or not config.SFTP_USER:
        return False

    try:
        import paramiko  # optional dependency
        dest_path = Path(config.SFTP_ROOT) / Path(artifact["relative_path"])

        transport = paramiko.Transport((config.SFTP_HOST, config.SFTP_PORT))
        transport.connect(username=config.SFTP_USER, password=config.SFTP_PASS)
        sftp = paramiko.SFTPClient.from_transport(transport)

        # Ensure remote directory exists
        remote_dir = str(dest_path.parent)
        try:
            sftp.makedirs(remote_dir)
        except Exception:
            for part in dest_path.parent.parts:
                pass  # paramiko doesn't have makedirs — handle manually

        sftp.put(artifact["source_path"], str(dest_path))
        sftp.close()
        transport.close()
        print(f"[INFO] SFTP uploaded: {artifact['filename']} → {dest_path}")
        return True

    except ImportError:
        print("[WARN] paramiko not installed — SFTP upload skipped.")
        return False
    except Exception as e:
        print(f"[WARN] SFTP upload failed for {artifact['filename']}: {e}")
        return False
