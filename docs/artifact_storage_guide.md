# Artifact Storage Guide

**Phase:** 6.35  
**Audience:** Admin / DevOps

---

## Directory Structure

```
public_html/
└── downloads/
    └── Aethermoor/
        ├── latest/               ← symlink or redirect to current version (optional)
        └── {version}/
            ├── AethermoorSetup-{version}.exe
            ├── Aethermoor-{version}-portable.zip
            └── manifest.json
```

Example for version `0.2.0`:
```
public_html/downloads/Aethermoor/0.2.0/
├── AethermoorSetup-0.2.0.exe          (~80 MB)
├── Aethermoor-0.2.0-portable.zip      (~95 MB)
└── manifest.json                      (~5 KB)
```

---

## Upload Process

The build agent uploads via SFTP after compiling artifacts. Configure in `build_agent/.env`:

```env
SFTP_HOST=ftp.aethermoor.tech
SFTP_USER=your_ftp_username
SFTP_PASSWORD=your_ftp_password
SFTP_REMOTE_PATH=/public_html/downloads/Aethermoor
```

The agent creates the `{version}/` subdirectory and uploads each artifact. After upload, it registers the artifact metadata (URL, checksum, size) via `POST /api/agent/jobs/{id}/artifact`.

If SFTP credentials are not configured, the agent registers artifacts with a `file_path` but no `download_url`. The admin must manually upload files and update the URL.

---

## Manual Upload (Fallback)

If SFTP is not available:

1. Build locally using `cd launcher && npm run tauri build`
2. Find artifacts in `launcher/src-tauri/target/release/bundle/`
3. Upload via Afrihost cPanel File Manager to `public_html/downloads/Aethermoor/{version}/`
4. In admin panel: edit the build job's artifact URLs manually

---

## Public URLs

Artifacts are served as static files by Apache. No PHP processing on download.

Pattern: `https://aethermoor.tech/downloads/Aethermoor/{version}/{filename}`

Example:
- `https://aethermoor.tech/downloads/Aethermoor/0.2.0/AethermoorSetup-0.2.0.exe`
- `https://aethermoor.tech/downloads/Aethermoor/0.2.0/manifest.json`

---

## `.htaccess` for Downloads Directory

Create `public_html/downloads/.htaccess`:

```apache
# Serve EXE with correct MIME type and force download
<FilesMatch "\.exe$">
    Header set Content-Type "application/octet-stream"
    Header set Content-Disposition "attachment"
</FilesMatch>

# No directory browsing
Options -Indexes

# Allow large file downloads without timeout
<IfModule mod_deflate.c>
    SetEnvIfNoCase Request_URI "\.exe$" no-gzip dont-vary
    SetEnvIfNoCase Request_URI "\.zip$" no-gzip dont-vary
</IfModule>
```

---

## Manifest JSON Format

`manifest.json` produced by the build agent:

```json
{
  "version": "0.2.0",
  "generated_at": "2026-06-15T14:30:00Z",
  "files": [
    {
      "path": "AethermoorSetup-0.2.0.exe",
      "size": 83886080,
      "sha256": "a3f5c8d2e1b4..."
    },
    {
      "path": "Aethermoor-0.2.0-portable.zip",
      "size": 99614720,
      "sha256": "b7e2a9c4f3d1..."
    }
  ]
}
```

This is also served at `/api/launcher/manifest` by the server for launcher sync.

---

## Storage Estimates

| Artifact | Estimated Size |
|---|---|
| NSIS installer (.exe) | 60–120 MB |
| Portable ZIP (.zip) | 70–130 MB |
| manifest.json | < 10 KB |
| **Per release total** | **~180 MB** |

For 10 releases: ~1.8 GB. Check Afrihost disk quota via cPanel.

---

## Cleanup Policy

Recommended: keep the 3 most recent published releases online.

To remove an old release:
1. Delete `public_html/downloads/Aethermoor/{old_version}/` via cPanel or SFTP
2. Set `download_url = NULL` and `portable_url = NULL` in `launcher_releases` for that version

Old versions remain in the `launcher_releases` table for history (with null URLs).
