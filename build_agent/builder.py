"""
Aethermoor Build Agent — Builder
Runs `npm run tauri build` in the launcher directory and captures output.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import config


class BuildResult:
    def __init__(self):
        self.success        = False
        self.error          = None
        self.artifacts      = []   # list of dicts
        self.log_lines      = []   # list of (level, message)

    def log(self, level, message):
        self.log_lines.append({"level": level, "message": message})
        print(f"[{level.upper()}] {message}", flush=True)


def sha256_of(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def find_build_artifacts(version: str) -> list[dict]:
    """Scan the Tauri build output directory for installer and portable zip."""
    target_dir = Path(config.LAUNCHER_DIR) / "src-tauri" / "target" / "release" / "bundle"
    artifacts  = []

    # NSIS installer (.exe)
    nsis_dir = target_dir / "nsis"
    if nsis_dir.exists():
        for exe in nsis_dir.glob("*.exe"):
            artifacts.append({
                "source_path": str(exe),
                "artifact_type": "installer",
                "filename": exe.name,
            })

    # MSI installer
    msi_dir = target_dir / "msi"
    if msi_dir.exists():
        for msi in msi_dir.glob("*.msi"):
            artifacts.append({
                "source_path": str(msi),
                "artifact_type": "installer",
                "filename": msi.name,
            })

    return artifacts


def build_portable_zip(version: str, installer_paths: list[str]) -> dict | None:
    """Create a portable ZIP by zipping the release binary."""
    release_bin = Path(config.LAUNCHER_DIR) / "src-tauri" / "target" / "release" / "aethermoor-launcher.exe"
    if not release_bin.exists():
        # Try alternate names
        for name in ["Aethermoor.exe", "aethermoor_launcher.exe"]:
            candidate = release_bin.parent / name
            if candidate.exists():
                release_bin = candidate
                break
        else:
            return None

    zip_name   = f"AethermoorLauncher-{version}-portable.zip"
    zip_path   = Path(config.RELEASES_DIR) / f"v{version}" / zip_name

    zip_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.make_archive(
        str(zip_path.with_suffix("")),
        "zip",
        root_dir=str(release_bin.parent),
        base_dir=release_bin.name,
    )

    if zip_path.exists():
        return {
            "source_path": str(zip_path),
            "artifact_type": "portable",
            "filename": zip_name,
        }
    return None


def generate_manifest(version: str, artifacts: list[dict]) -> dict | None:
    """Create manifest.json describing this release."""
    manifest = {
        "version": version,
        "generated_at": int(time.time()),
        "release_date": time.strftime("%Y-%m-%d"),
        "files": [],
    }
    for a in artifacts:
        if a.get("relative_path"):
            manifest["files"].append({
                "name":     a["filename"],
                "type":     a["artifact_type"],
                "path":     a["relative_path"],
                "size":     a["file_size"],
                "sha256":   a["checksum_sha256"],
                "url":      a["download_url"],
            })

    manifest_path = Path(config.RELEASES_DIR) / f"v{version}" / "manifest.json"
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, indent=2))
    return {
        "source_path": str(manifest_path),
        "artifact_type": "manifest",
        "filename": "manifest.json",
    }


def generate_checksums(version: str, artifacts: list[dict]) -> dict | None:
    """Create checksums.sha256 for all artifacts."""
    lines = []
    for a in artifacts:
        src = a.get("source_path")
        if src and Path(src).exists():
            lines.append(f"{sha256_of(src)}  {a['filename']}")

    if not lines:
        return None

    cs_path = Path(config.RELEASES_DIR) / f"v{version}" / "checksums.sha256"
    cs_path.parent.mkdir(parents=True, exist_ok=True)
    cs_path.write_text("\n".join(lines) + "\n")
    return {
        "source_path": str(cs_path),
        "artifact_type": "checksums",
        "filename": "checksums.sha256",
    }


def run_build(job: dict, on_log=None) -> BuildResult:
    """
    Full build pipeline:
      1. npm install (if needed)
      2. npm run tauri build
      3. Copy artifacts to releases/vX.Y.Z/
      4. Generate manifest + checksums
    """
    result  = BuildResult()
    version = job["version_string"]
    log     = on_log or result.log

    launcher_dir = config.LAUNCHER_DIR
    release_dir  = Path(config.RELEASES_DIR) / f"v{version}"
    release_dir.mkdir(parents=True, exist_ok=True)

    # ── Step 1: npm install ────────────────────────────────────────────────────
    log("info", f"=== Aethermoor Build Agent v{version} ===")
    log("info", f"Launcher dir: {launcher_dir}")
    log("info", f"Release dir:  {release_dir}")

    node_modules = Path(launcher_dir) / "node_modules"
    if not node_modules.exists():
        log("info", "Running npm install…")
        proc = subprocess.run(
            ["npm", "install"],
            cwd=launcher_dir,
            capture_output=True, text=True, timeout=300
        )
        for line in proc.stdout.splitlines():
            log("info", line)
        for line in proc.stderr.splitlines():
            log("warning", line)
        if proc.returncode != 0:
            result.error = f"npm install failed (exit {proc.returncode})"
            return result

    # ── Step 2: tauri build ────────────────────────────────────────────────────
    log("info", "Running: npm run tauri build")
    cmd  = ["npm", "run", "tauri", "build"]
    env  = {**os.environ, "TAURI_PRIVATE_KEY": "", "TAURI_KEY_PASSWORD": ""}

    proc = subprocess.Popen(
        cmd, cwd=launcher_dir, env=env,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, bufsize=1
    )

    start   = time.time()
    timed_out = False

    for line in proc.stdout:
        line = line.rstrip()
        if line:
            lvl = "error" if re.search(r"\b(error|failed|fatal)\b", line, re.I) else "info"
            log(lvl, line)
        if time.time() - start > config.BUILD_TIMEOUT_SEC:
            proc.kill()
            timed_out = True
            break

    proc.wait()

    if timed_out:
        result.error = f"Build timed out after {config.BUILD_TIMEOUT_SEC}s"
        return result
    if proc.returncode != 0:
        result.error = f"tauri build failed with exit code {proc.returncode}"
        return result

    log("info", "Tauri build completed successfully.")

    # ── Step 3: collect artifacts ──────────────────────────────────────────────
    raw_artifacts = find_build_artifacts(version)
    if not raw_artifacts:
        result.error = "Build succeeded but no artifacts found in target/release/bundle/"
        return result

    # Copy to releases dir and compute checksums
    final_artifacts = []
    for a in raw_artifacts:
        src   = Path(a["source_path"])
        dest  = release_dir / a["filename"]
        shutil.copy2(str(src), str(dest))

        rel_path   = f"releases/v{version}/{a['filename']}"
        public_url = f"{config.RELEASES_PUBLIC_URL}/v{version}/{a['filename']}"
        cksum      = sha256_of(str(dest))
        size       = dest.stat().st_size

        entry = {
            "source_path":    str(dest),
            "artifact_type":  a["artifact_type"],
            "filename":       a["filename"],
            "relative_path":  rel_path,
            "download_url":   public_url,
            "file_size":      size,
            "checksum_sha256": cksum,
        }
        final_artifacts.append(entry)
        log("info", f"Artifact: {a['filename']} ({size:,} bytes) SHA256={cksum[:16]}…")

    # ── Step 4: portable zip ───────────────────────────────────────────────────
    installer_paths = [a["source_path"] for a in final_artifacts if a["artifact_type"] == "installer"]
    portable = build_portable_zip(version, installer_paths)
    if portable:
        dest  = release_dir / portable["filename"]
        if not Path(portable["source_path"]).samefile(dest) if Path(portable["source_path"]).exists() else True:
            shutil.copy2(portable["source_path"], str(dest))
        cksum = sha256_of(str(dest))
        size  = dest.stat().st_size
        portable.update({
            "source_path":    str(dest),
            "relative_path":  f"releases/v{version}/{portable['filename']}",
            "download_url":   f"{config.RELEASES_PUBLIC_URL}/v{version}/{portable['filename']}",
            "file_size":      size,
            "checksum_sha256": cksum,
        })
        final_artifacts.append(portable)
        log("info", f"Portable ZIP: {portable['filename']} ({size:,} bytes)")
    else:
        log("warning", "Could not create portable ZIP (binary not found).")

    # ── Step 5: manifest + checksums ──────────────────────────────────────────
    manifest_entry = generate_manifest(version, final_artifacts)
    if manifest_entry:
        cs = sha256_of(manifest_entry["source_path"])
        sz = Path(manifest_entry["source_path"]).stat().st_size
        manifest_entry.update({
            "relative_path":  f"releases/v{version}/manifest.json",
            "download_url":   f"{config.RELEASES_PUBLIC_URL}/v{version}/manifest.json",
            "file_size":      sz,
            "checksum_sha256": cs,
        })
        final_artifacts.append(manifest_entry)

    checksums_entry = generate_checksums(version, final_artifacts)
    if checksums_entry:
        cs = sha256_of(checksums_entry["source_path"])
        sz = Path(checksums_entry["source_path"]).stat().st_size
        checksums_entry.update({
            "relative_path":  f"releases/v{version}/checksums.sha256",
            "download_url":   f"{config.RELEASES_PUBLIC_URL}/v{version}/checksums.sha256",
            "file_size":      sz,
            "checksum_sha256": cs,
        })
        final_artifacts.append(checksums_entry)

    result.success   = True
    result.artifacts = final_artifacts
    log("info", f"Build pipeline complete. {len(final_artifacts)} artifact(s) ready.")
    return result
