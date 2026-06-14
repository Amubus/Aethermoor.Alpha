// Prevents additional console window on Windows in release builds
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::PathBuf;
use tauri::Manager;

// ─── Data types ──────────────────────────────────────────────────────────────

#[derive(serde::Deserialize)]
struct ManifestEntry {
    content_key: String,
    path: String,
    checksum: String,
    download_url: Option<String>,
}

#[derive(serde::Serialize)]
struct VerifyResult {
    missing: Vec<String>,
    corrupt: Vec<String>,
    ok_count: usize,
}

// ─── Tauri Commands ───────────────────────────────────────────────────────────

/// Returns the absolute path to the local asset cache directory,
/// creating it if it doesn't exist.
#[tauri::command]
async fn get_asset_cache_dir(app: tauri::AppHandle) -> Result<String, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot get app data dir: {e}"))?;
    let asset_dir = data_dir.join("assets");
    std::fs::create_dir_all(&asset_dir)
        .map_err(|e| format!("Cannot create asset dir: {e}"))?;
    Ok(asset_dir.to_string_lossy().to_string())
}

/// Compute the SHA-256 hex digest of a local file.
#[tauri::command]
async fn file_checksum(path: String) -> Result<String, String> {
    let mut file = std::fs::File::open(&path)
        .map_err(|e| format!("Cannot open {path}: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = file.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 { break; }
        hasher.update(&buf[..n]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

/// Returns true if the local file matches the expected SHA-256 checksum.
#[tauri::command]
async fn verify_file_checksum(path: String, expected: String) -> Result<bool, String> {
    if !std::path::Path::new(&path).exists() {
        return Ok(false);
    }
    let actual = file_checksum(path).await?;
    Ok(actual == expected)
}

/// Download a file from `url` and save it to `dest_path`.
/// Returns the number of bytes written.
#[tauri::command]
async fn download_file(url: String, dest_path: String) -> Result<u64, String> {
    let response = reqwest::get(&url)
        .await
        .map_err(|e| format!("HTTP error for {url}: {e}"))?;

    if !response.status().is_success() {
        return Err(format!("HTTP {} for {url}", response.status()));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Read error: {e}"))?;

    let size = bytes.len() as u64;

    // Ensure parent directory exists
    if let Some(parent) = std::path::Path::new(&dest_path).parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Cannot create dirs for {dest_path}: {e}"))?;
    }

    std::fs::write(&dest_path, &bytes)
        .map_err(|e| format!("Cannot write {dest_path}: {e}"))?;

    Ok(size)
}

/// Verify all entries in a manifest against the local cache.
/// Returns lists of missing and corrupt keys.
#[tauri::command]
async fn verify_installation(
    app: tauri::AppHandle,
    manifest: Vec<ManifestEntry>,
) -> Result<VerifyResult, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    let asset_dir = data_dir.join("assets");

    let mut missing: Vec<String> = Vec::new();
    let mut corrupt: Vec<String> = Vec::new();
    let mut ok_count: usize = 0;

    for entry in &manifest {
        let local_path = asset_dir.join(&entry.path);
        if !local_path.exists() {
            missing.push(entry.content_key.clone());
            continue;
        }
        match verify_file_checksum(
            local_path.to_string_lossy().to_string(),
            entry.checksum.clone(),
        )
        .await
        {
            Ok(true) => { ok_count += 1; }
            _ => { corrupt.push(entry.content_key.clone()); }
        }
    }

    Ok(VerifyResult { missing, corrupt, ok_count })
}

/// Return local path for a given asset relative path (under the asset cache dir).
#[tauri::command]
async fn asset_local_path(
    app: tauri::AppHandle,
    relative_path: String,
) -> Result<String, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    let full_path = data_dir.join("assets").join(&relative_path);
    Ok(full_path.to_string_lossy().to_string())
}

/// Check whether the local asset cache contains a file matching a checksum.
#[tauri::command]
async fn asset_is_cached(
    app: tauri::AppHandle,
    relative_path: String,
    checksum: String,
) -> Result<bool, String> {
    let local = asset_local_path(app, relative_path).await?;
    verify_file_checksum(local, checksum).await
}

/// Delete the entire asset cache (repair/re-download all assets).
#[tauri::command]
async fn clear_asset_cache(app: tauri::AppHandle) -> Result<(), String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    let asset_dir = data_dir.join("assets");
    if asset_dir.exists() {
        std::fs::remove_dir_all(&asset_dir)
            .map_err(|e| format!("Cannot remove asset cache: {e}"))?;
    }
    std::fs::create_dir_all(&asset_dir)
        .map_err(|e| format!("Cannot recreate asset cache: {e}"))?;
    Ok(())
}

/// Get the current launcher/app version.
#[tauri::command]
async fn get_launcher_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

/// Open the game in a new Tauri window, passing the JWT as a fragment.
/// The game window loads the server URL with authentication pre-seeded.
#[tauri::command]
async fn open_game_window(
    app: tauri::AppHandle,
    server_url: String,
    jwt_token: String,
) -> Result<(), String> {
    use tauri::WebviewUrl;

    // Pass token as URL fragment so it doesn't appear in server logs
    let game_url = format!("{}/game#launcher_token={}", server_url.trim_end_matches('/'), jwt_token);
    let url = WebviewUrl::External(
        game_url.parse().map_err(|e| format!("Invalid URL: {e}"))?,
    );

    tauri::WebviewWindowBuilder::new(&app, "game", url)
        .title("Aethermoor")
        .inner_size(1280.0, 768.0)
        .min_inner_size(960.0, 540.0)
        .center()
        .build()
        .map_err(|e| format!("Cannot open game window: {e}"))?;

    Ok(())
}

// ─── Entry point ──────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_asset_cache_dir,
            file_checksum,
            verify_file_checksum,
            download_file,
            verify_installation,
            asset_local_path,
            asset_is_cached,
            clear_asset_cache,
            get_launcher_version,
            open_game_window,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Aethermoor Launcher");
}

fn main() {
    run();
}
