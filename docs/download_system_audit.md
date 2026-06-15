# Download System Audit — Phase 6.35

**Date:** 2026-06-15  
**Scope:** `website/download.html`, `/api/launcher/version`, artifact storage, download delivery

---

## Summary

The download system was broken before Phase 6.35. It now works correctly for the pre-release (no builds yet) state and will work fully once the first build agent run completes.

---

## Issues Found and Fixed

### DL-1 — Download page linked to `.bat` file (CRITICAL)

| | Before | After |
|---|---|---|
| Button href | `downloads/Aethermoor/Play-Aethermoor.bat` | Dynamic from `/api/launcher/version` |
| What user got | Windows batch file | Proper EXE installer |
| When no release | N/A | Graceful message: "Build pipeline not yet configured" |

**Fix:** `website/download.html` now fetches `/api/launcher/version` on load and populates both installer and portable buttons from the API response.

### DL-2 — API did not return portable fields

| Field | Before | After |
|---|---|---|
| `download_url` | Returned | Returned (renamed also as `installer_url` alias) |
| `portable_url` | Missing | Returned |
| `portable_checksum` | Missing | Returned |
| `portable_size` | Missing | Returned |
| `version_string` | Returned as `latest_version` | Returned as both `version` and `version_string` |
| `release_type` | Missing | Returned |

**Fix:** `LauncherApiController::versionCheck()` extended.

### DL-3 — API required `?current=` parameter

| | Before | After |
|---|---|---|
| Without `?current=` | `current` defaulted to `'0.0.0'`, always returned `update_available: true` | `update_available` returns `null` (informational only) |
| Download page usage | Called without param — got misleading response | Works correctly |

---

## Current Download Flow

```
User visits download.html
  → fetch /api/launcher/version
  → { version_string, download_url, portable_url, checksums, sizes }
  → If download_url: enable installer button with href
  → If portable_url: enable portable button with href
  → If neither: show "build in progress" message
  → On click: browser downloads from download_url (direct link)
```

---

## SHA-256 Verification

The download page shows the first 16 characters of each artifact's SHA-256 hash. Full hashes are in the API response. Users who want to verify:

```powershell
# Windows PowerShell
Get-FileHash AethermoorSetup-0.2.0.exe -Algorithm SHA256
```

---

## Delivery Architecture

Files are served as static files by Apache from the `downloads/` directory. No PHP processing on download — just Apache serving bytes. This is optimal for shared hosting.

```
Afrihost shared hosting
└── public_html/
    ├── index.php              (API router)
    └── downloads/
        └── Aethermoor/
            └── 0.2.0/
                ├── AethermoorSetup-0.2.0.exe    ← Apache serves directly
                ├── Aethermoor-0.2.0-portable.zip
                └── manifest.json
```

Apache config (via `.htaccess`) should ensure:
- `X-Content-Type-Options: nosniff`
- Correct MIME type for `.exe` (application/octet-stream)
- Direct download via `Content-Disposition: attachment` for EXE

---

## Storage Capacity

Afrihost shared hosting plan: check disk quota.  
Estimated per release: ~50-100 MB (NSIS installer) + ~80 MB (portable ZIP) = ~180 MB.  
Recommendation: keep the 3 most recent releases online; archive older ones.

---

## Outstanding

- SFTP upload from build agent to `downloads/` directory not yet configured. See `build_agent/uploader.py` — `SFTP_*` env vars needed.
- Direct Apache download headers (MIME type, Content-Disposition) should be verified once first EXE is deployed.
- Download counter / analytics not implemented.
