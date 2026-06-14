# Aethermoor — Launcher Architecture (Phase 2 · System 8b)

> **Status:** Specified. Implementation is Phase 3 (Electron client work).

## Purpose

The Aethermoor Launcher is an Electron wrapper that handles version management,
patching, server selection, and login before handing off to the game renderer.

## Windows (UI layout)

### Launcher window (800×600, no frame)

```
┌──────────────────────────────────┐
│  [Logo]     AETHERMOOR           │
│                                  │
│  Server: [aethermoor.com    ▼]   │
│                                  │
│  ┌──────────────────────────┐   │
│  │  Patch Notes             │   │
│  │  v0.3.1 — Party system   │   │
│  │  v0.3.0 — Instances      │   │
│  └──────────────────────────┘   │
│                                  │
│  [──────────── 100% ──────────]  │
│  Status: Up to date              │
│                                  │
│  Username: [____________]        │
│  Password: [____________]        │
│                       [PLAY]     │
└──────────────────────────────────┘
```

### Game window (1280×720, resizable)

Loads `frontend/play.html` after successful login. Token is passed via
`window.__AETHERMOOR_TOKEN__` so the client skips the login step.

## Launcher process flow

```javascript
// main.js (pseudo-code)
app.on('ready', async () => {
  const launcher = createWindow('launcher.html', {width:800, height:600});
  
  const serverUrl = getPreference('serverUrl', 'https://aethermoor.com');
  const remote = await fetch(`${serverUrl}/api/launcher/version`).json();
  const local  = require('./package.json').version;
  
  if (semver.gt(remote.version, local)) {
    await downloadPatch(remote.download_url, remote.checksum);
    app.relaunch();
    app.quit();
  }
  
  // User clicks PLAY after login
  ipcMain.on('login-success', (e, {token}) => {
    createGameWindow(token);
    launcher.close();
  });
});
```

## IPC channels

| Channel | Direction | Payload | Purpose |
|---|---|---|---|
| `login-success` | renderer → main | `{token, character_id}` | Open game window |
| `set-server` | renderer → main | `{url}` | Persist server preference |
| `check-update` | renderer → main | — | Trigger update check |
| `update-progress` | main → renderer | `{pct, status}` | Show download progress |
| `patch-complete` | main → renderer | — | Relaunch after patch |

## Server list

The launcher ships with a bundled server list (hardcoded in the release build):
```json
[
  {"name": "Aethermoor Official", "url": "https://aethermoor.com"},
  {"name": "Local Dev", "url": "http://localhost:8099"}
]
```

Players can add custom servers (private hosting). This is stored in Electron
`app.getPath('userData')/preferences.json`.

## Preferences stored

- `serverUrl` — last used server
- `rememberUsername` — boolean
- `username` — last used (if remember enabled)
- `windowBounds` — game window size/position
- `graphicsQuality` — low/medium/high (Phase 3 renderer settings)
