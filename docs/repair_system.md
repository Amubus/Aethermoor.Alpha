# Repair System (Phase 5.5)

## Overview

The repair system allows players to fix corrupted or missing game assets with a single
button click. It clears the local asset cache and forces a full re-download of every
published asset from the server.

## How to repair

In the launcher, click the **Repair** button (next to the Play button).

1. A confirmation dialog appears: "This will re-verify and re-download all game assets. Continue?"
2. On confirmation, the Rust command `clear_asset_cache` deletes and recreates the
   `%AppData%\Aethermoor\assets\` directory.
3. The asset sync runs with `forceAll: true`, queuing every manifest entry for download.
4. Progress is displayed in the sync bar.
5. When complete, the Play button re-enables.

## When to use repair

- Game assets display incorrectly (corrupt PNG, wrong sprite)
- Launcher reports "Sync error" after repeated retries
- After a manual deletion of the asset cache folder
- After a failed partial update (e.g. interrupted download)

## Implementation

```js
// launcher.js
async function handleRepair() {
  await invoke('clear_asset_cache');        // Rust: rm -rf assets/ && mkdir assets/
  await runAssetSync(true);                 // forceAll = true
}
```

```rust
// main.rs
#[tauri::command]
async fn clear_asset_cache(app: tauri::AppHandle) -> Result<(), String> {
    let asset_dir = app.path().app_data_dir()?.join("assets");
    if asset_dir.exists() { std::fs::remove_dir_all(&asset_dir)?; }
    std::fs::create_dir_all(&asset_dir)?;
    Ok(())
}
```

## Settings screen: Clear Cache

The Settings screen also provides a **Clear Cache** button. This calls `clear_asset_cache`
without running the sync — useful for freeing disk space before uninstalling.

## Data that is NOT affected by repair

| Data | Location | Affected? |
|---|---|---|
| Asset cache | `%AppData%\Aethermoor\assets\` | **Yes** — cleared and re-downloaded |
| Launcher settings | `%AppData%\Aethermoor\launcher-settings.json` | No |
| Saved JWT / remember-me | Same settings file | No |
| Game character data | Server-side database | No |

## See also

- [asset_sync_system.md](asset_sync_system.md)
- [manifest_system.md](manifest_system.md)
