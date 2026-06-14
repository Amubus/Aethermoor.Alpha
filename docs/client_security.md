# Client Security (Phase 5.5)

## Overview

Security between the Tauri launcher and the PHP backend covers: authentication
handoff to the game window, download integrity, and the Tauri capability allowlist.

## JWT handoff to game window

The game runs in a separate `WebviewWindow` at `{serverUrl}/game`. Because the
launcher (`tauri://localhost`) and the game server are different origins, cookies
cannot cross the boundary. JWT is passed as a URL fragment instead:

```
https://aethermoor.tech/game#launcher_token=eyJ...
```

**Why a fragment:**
- The fragment (`#`) is never sent to the server in HTTP requests — it does not appear
  in access logs, proxy logs, or network captures at the server level.
- The browser (WebView2) can read it via `window.location.hash`.

**`frontend/js/launcher_bridge.js`** (loaded before any game JS):

```js
const match = window.location.hash.match(/[#&]launcher_token=([^&]+)/);
if (match) {
  sessionStorage.setItem('auth_token', decodeURIComponent(match[1]));
  history.replaceState(null, '', location.pathname + location.search);
}
```

- JWT is moved from the URL to `sessionStorage` and the fragment is cleaned from the
  address bar.
- `sessionStorage` is per-tab and is cleared when the tab/window closes — the game
  window not the browser profile.
- The existing `api_client.js` reads `auth_token` from `sessionStorage` transparently.

## Download integrity

Every downloaded file is verified against its SHA-256 checksum stored in the server-side
database (asset manifest or `launcher_releases.installer_checksum`):

```rust
// Tauri command: verify_file_checksum
let actual = sha256(local_file);
Ok(actual == expected)
```

If a checksum does not match:
- For assets: the file is flagged as corrupt; re-downloaded on next sync
- For the installer: download is aborted and the user is shown an error message

## Tauri capability allowlist

`launcher/src-tauri/capabilities/default.json` explicitly lists every permission
JS can use. No blanket `"all"` permissions. Key grants:

| Permission | Justification |
|---|---|
| `fs:allow-appdata-read/write-recursive` | Asset cache under `%AppData%\Aethermoor\` |
| `http:default` | `fetch()` for API calls |
| `store:allow-*` | Settings persistence (no raw filesystem access) |
| `process:allow-exit` | Quit button |
| `opener:allow-open-url` | Open register page in default browser |
| `shell:allow-open` | Open installer EXE after download |

JS code cannot access arbitrary filesystem paths — only paths within `%AppData%\Aethermoor\`
are permitted via the `fs` plugin.

## Content Security Policy

`tauri.conf.json`:
```
default-src 'self' tauri: asset: https://*.aethermoor.tech;
img-src 'self' data: blob: https:;
style-src 'self' 'unsafe-inline';
script-src 'self' 'unsafe-inline'
```

- Scripts are restricted to `'self'` (no external script loading)
- Images can come from `https:` (for news images from the server)
- No `eval`, no `data:` scripts

## Known constraints

| Constraint | Mitigation |
|---|---|
| NSIS installer not code-signed | SmartScreen shows warning; accepted risk for indie game without EV cert (~$300/year) |
| JWT in `sessionStorage` not encrypted | `sessionStorage` is only accessible within the same origin/tab — acceptable for a game |
| `CORS_ORIGINS = *` in PHP config | Must be tightened to `https://aethermoor.tech` before public launch (see `backend_php/config/config.php`) |

## See also

- [launcher_architecture.md](launcher_architecture.md) — Tauri command allowlist
- [distribution_architecture.md](distribution_architecture.md) — HTTPS / checksum flow
- [security_remediation.md](security_remediation.md) — prior security work (Phase 0.5)
