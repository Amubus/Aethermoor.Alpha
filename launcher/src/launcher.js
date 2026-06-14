/**
 * Aethermoor Launcher — main state machine
 *
 * States: LOGIN → CHECKING → UPDATING → READY → PLAYING
 *
 * Tauri commands are accessed via window.__TAURI__.core.invoke()
 * (tauri.conf.json has withGlobalTauri: true)
 */

import { AssetUpdater } from './updater.js';
import { SettingsManager } from './settings.js';

// ─── Tauri bridge ────────────────────────────────────────────────────────────

const tauri = () => window.__TAURI__?.core;
const invoke = (cmd, args) => tauri()?.invoke(cmd, args) ?? Promise.reject('Not in Tauri');

// ─── State ───────────────────────────────────────────────────────────────────

let state = {
  phase:       'LOGIN',   // LOGIN | CHECKING | UPDATING | READY | PLAYING
  jwt:         null,
  username:    null,
  serverUrl:   null,
  latestVer:   null,
  installedVer: null,
  telemetry:   false,
};

const settings = new SettingsManager();
let updater = null;

// ─── DOM refs ────────────────────────────────────────────────────────────────

const $ = id => document.getElementById(id);

const screens = {
  login:    $('screen-login'),
  main:     $('screen-main'),
  settings: $('screen-settings'),
};

// ─── Screen routing ──────────────────────────────────────────────────────────

let prevScreen = 'login';

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('active', k === name);
  });
  prevScreen = name;
}

// ─── Status helpers ──────────────────────────────────────────────────────────

function setStatus(msg) {
  $('status-bar').textContent = msg;
}

function setSyncVisible(visible) {
  $('sync-box').classList.toggle('hidden', !visible);
}

function setProgress(percent, detail) {
  $('progress-bar').style.width = Math.min(100, percent) + '%';
  $('sync-percent').textContent = Math.round(percent) + '%';
  if (detail !== undefined) $('sync-detail').textContent = detail;
}

function setSyncStatus(msg) {
  $('sync-status-text').textContent = msg;
}

// ─── Play button state ───────────────────────────────────────────────────────

function setPlayButton(mode) {
  const btn = $('btn-play');
  btn.disabled = false;
  if (mode === 'play') {
    btn.textContent = 'Play Aethermoor';
    btn.classList.add('btn-play');
    btn.onclick = handlePlay;
  } else if (mode === 'update') {
    btn.textContent = 'Update & Play';
    btn.onclick = handleUpdate;
  } else if (mode === 'checking') {
    btn.textContent = 'Checking…';
    btn.disabled = true;
  } else if (mode === 'updating') {
    btn.textContent = 'Updating…';
    btn.disabled = true;
  } else {
    btn.textContent = 'Loading…';
    btn.disabled = true;
  }
}

// ─── Auth ────────────────────────────────────────────────────────────────────

async function handleLogin(e) {
  e.preventDefault();
  const username = $('inp-username').value.trim();
  const password = $('inp-password').value;
  const remember = $('chk-remember').checked;

  $('login-error').classList.add('hidden');
  $('btn-login').disabled = true;
  $('btn-login').textContent = 'Logging in…';

  try {
    const res = await apiPost('/api/auth/login', { username, password });
    if (!res.ok) throw new Error(res.error || 'Login failed');

    const { token } = res.data;
    state.jwt = token;
    state.username = username;

    if (remember) {
      await settings.set('remembered_jwt', token);
      await settings.set('remembered_username', username);
    } else {
      await settings.set('remembered_jwt', null);
      await settings.set('remembered_username', null);
    }

    await sendTelemetry('login');
    enterMain();
  } catch (err) {
    $('login-error').textContent = err.message;
    $('login-error').classList.remove('hidden');
  } finally {
    $('btn-login').disabled = false;
    $('btn-login').textContent = 'Login';
  }
}

async function handleLogout() {
  state.jwt = null;
  state.username = null;
  await settings.set('remembered_jwt', null);
  await settings.set('remembered_username', null);
  showScreen('login');
}

// ─── Main screen ─────────────────────────────────────────────────────────────

async function enterMain() {
  $('lbl-username').textContent = state.username ?? '—';
  showScreen('main');
  setPlayButton('checking');
  setSyncVisible(false);

  // Load launcher version
  try {
    const ver = await invoke('get_launcher_version');
    $('lbl-launcher-ver').textContent = 'v' + ver;
  } catch (_) {}

  // Load news and version check in parallel
  await Promise.allSettled([loadNews(), checkVersion()]);
}

async function loadNews() {
  try {
    const res = await apiFetch('/api/launcher/news');
    if (!res.ok) return;
    renderNews(res.data.items ?? []);
  } catch (_) {
    $('news-list').innerHTML = '<div class="news-loading">Could not load news.</div>';
  }
}

function renderNews(items) {
  if (!items.length) {
    $('news-list').innerHTML = '<div class="news-loading">No news yet.</div>';
    return;
  }
  $('news-list').innerHTML = items.map(item => `
    <div class="news-item${item.pinned ? ' pinned' : ''}">
      <div class="news-item-header">
        <span class="news-item-title">${esc(item.title)}</span>
        <span class="news-item-cat ${esc(item.category)}">${esc(item.category)}</span>
      </div>
      <div class="news-item-body">${esc(item.body)}</div>
      <div class="news-item-date">${formatDate(item.published_at)}</div>
    </div>
  `).join('');
}

async function checkVersion() {
  try {
    const installedVer = await settings.get('installed_version') ?? '0.0.0';
    state.installedVer = installedVer;
    $('lbl-installed-ver').textContent = installedVer === '0.0.0' ? 'Not installed' : installedVer;

    const res = await apiFetch('/api/launcher/version-check?current=' + encodeURIComponent(installedVer));
    if (!res.ok) throw new Error('Version check failed');

    const { latest, update_available, mandatory, patch_notes } = res.data;
    state.latestVer = latest?.version_string ?? installedVer;
    $('lbl-latest-ver').textContent = state.latestVer;

    if (patch_notes) {
      $('patch-notes-text').textContent = patch_notes;
      $('patch-notes-box').classList.remove('hidden');
    }

    if (update_available && mandatory) {
      setStatus('A mandatory update is required.');
      setPlayButton('update');
    } else if (update_available) {
      setStatus('Update available — optional.');
      setPlayButton('update');
    } else {
      // No game update needed — check asset sync
      await runAssetSync(false);
    }
  } catch (err) {
    setStatus('Version check failed: ' + err.message);
    setPlayButton('play');
  }
}

// ─── Asset sync ──────────────────────────────────────────────────────────────

async function runAssetSync(forceAll) {
  setSyncVisible(true);
  setSyncStatus(forceAll ? 'Verifying all files…' : 'Checking assets…');
  setProgress(0, '');
  setPlayButton('checking');

  try {
    updater = new AssetUpdater(state.serverUrl, state.jwt);
    const result = await updater.sync({
      forceAll,
      onProgress: (pct, detail) => {
        setProgress(pct, detail);
        setSyncStatus(forceAll ? 'Repairing…' : 'Syncing assets…');
        setPlayButton('updating');
      },
    });

    setSyncVisible(false);

    if (result.downloaded > 0) {
      setStatus(`Updated ${result.downloaded} asset(s). Ready to play.`);
    } else if (result.verified > 0) {
      setStatus(`All ${result.verified} asset(s) verified.`);
    } else {
      setStatus('Ready to play.');
    }

    setPlayButton('play');
  } catch (err) {
    setSyncVisible(false);
    setStatus('Asset sync error: ' + err.message);
    setPlayButton('play');
  }
}

// ─── Game launch ─────────────────────────────────────────────────────────────

async function handlePlay() {
  if (!state.jwt) { setStatus('Not logged in.'); return; }
  setPlayButton('checking');
  setStatus('Launching…');
  await sendTelemetry('game_launch');
  try {
    await invoke('open_game_window', {
      serverUrl: state.serverUrl,
      jwtToken:  state.jwt,
    });
    setStatus('Game window opened.');
    setPlayButton('play');
  } catch (err) {
    setStatus('Launch failed: ' + err.message);
    setPlayButton('play');
  }
}

// ─── Update ──────────────────────────────────────────────────────────────────

async function handleUpdate() {
  setSyncVisible(true);
  setSyncStatus('Downloading update…');
  setPlayButton('updating');
  setProgress(0, '');

  try {
    // Download the installer package
    const res = await apiFetch('/api/launcher/version-check?current=0.0.0');
    if (!res.ok) throw new Error('Cannot get download URL');

    const downloadUrl = res.data.latest?.download_url;
    if (!downloadUrl) throw new Error('No download URL available');

    // Find a temp path for the installer
    const cacheDir = await invoke('get_asset_cache_dir');
    const installerPath = cacheDir.replace('assets', 'update') + '/AethermoorSetup.exe';

    setProgress(20, 'Downloading installer…');
    await invoke('download_file', { url: downloadUrl, destPath: installerPath });

    // Verify checksum if provided
    const checksum = res.data.latest?.installer_checksum;
    if (checksum) {
      setProgress(80, 'Verifying installer…');
      const ok = await invoke('verify_file_checksum', { path: installerPath, expected: checksum });
      if (!ok) throw new Error('Installer checksum mismatch — download may be corrupt');
    }

    setProgress(100, 'Launching installer…');
    await sendTelemetry('update_install', { version: res.data.latest?.version_string });

    // Open installer via shell opener
    await window.__TAURI__.opener.openPath(installerPath);
    setStatus('Installer launched. Restart after installation completes.');
    setSyncVisible(false);
    setPlayButton('checking');
  } catch (err) {
    setSyncVisible(false);
    setStatus('Update failed: ' + err.message);
    setPlayButton('update');
  }
}

// ─── Repair ──────────────────────────────────────────────────────────────────

async function handleRepair() {
  const ok = confirm('This will re-verify and re-download all game assets. Continue?');
  if (!ok) return;
  await sendTelemetry('repair');
  setStatus('Clearing asset cache…');
  try {
    await invoke('clear_asset_cache');
    await runAssetSync(true);
  } catch (err) {
    setStatus('Repair failed: ' + err.message);
  }
}

// ─── Telemetry ───────────────────────────────────────────────────────────────

async function sendTelemetry(eventType, extra = {}) {
  if (!state.telemetry) return;
  try {
    const launcherVer = await invoke('get_launcher_version').catch(() => '0.0.0');
    const osInfo = navigator.userAgent.slice(0, 120);
    await apiPost('/api/launcher/telemetry', {
      event_type: eventType,
      launcher_ver: launcherVer,
      os_info: osInfo,
      ...extra,
    });
  } catch (_) {}
}

// ─── Settings screen ─────────────────────────────────────────────────────────

async function openSettings() {
  const serverUrl = await settings.get('server_url') ?? 'https://aethermoor.tech';
  const telemetry = await settings.get('telemetry') ?? false;

  $('set-server-url').value = serverUrl;
  $('set-telemetry').checked = telemetry;

  try {
    const cacheDir = await invoke('get_asset_cache_dir');
    $('lbl-cache-path').textContent = cacheDir;
  } catch (_) {
    $('lbl-cache-path').textContent = '—';
  }

  showScreen('settings');
}

async function saveSettings() {
  const newUrl = $('set-server-url').value.trim().replace(/\/$/, '');
  const newTel = $('set-telemetry').checked;

  if (newUrl && newUrl !== state.serverUrl) {
    state.serverUrl = newUrl;
    await settings.set('server_url', newUrl);
  }

  if (newTel !== state.telemetry) {
    state.telemetry = newTel;
    await settings.set('telemetry', newTel);
  }

  backFromSettings();
}

function backFromSettings() {
  showScreen(state.jwt ? 'main' : 'login');
}

// ─── API helpers ─────────────────────────────────────────────────────────────

function apiUrl(path) {
  return (state.serverUrl || 'https://aethermoor.tech') + path;
}

async function apiFetch(path) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.jwt) headers['Authorization'] = 'Bearer ' + state.jwt;
  const res = await fetch(apiUrl(path), { headers });
  return res.json();
}

async function apiPost(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.jwt) headers['Authorization'] = 'Bearer ' + state.jwt;
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return res.json();
}

// ─── Utilities ───────────────────────────────────────────────────────────────

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (_) { return iso; }
}

// ─── Server status ───────────────────────────────────────────────────────────

async function checkServerStatus() {
  try {
    const res = await apiFetch('/api/launcher/status');
    if (res.ok && res.data?.status === 'online') {
      $('login-status').textContent = `Server online · v${res.data.game_version ?? '—'}`;
    } else {
      $('login-status').textContent = 'Server status unknown';
    }
  } catch (_) {
    $('login-status').textContent = 'Cannot reach server';
  }
}

// ─── Auto-login ──────────────────────────────────────────────────────────────

async function tryAutoLogin() {
  const savedJwt  = await settings.get('remembered_jwt');
  const savedUser = await settings.get('remembered_username');
  if (savedJwt && savedUser) {
    state.jwt      = savedJwt;
    state.username = savedUser;
    await enterMain();
  }
}

// ─── Init ────────────────────────────────────────────────────────────────────

async function init() {
  // Load persisted settings
  state.serverUrl = (await settings.get('server_url')) ?? 'https://aethermoor.tech';
  state.telemetry = (await settings.get('telemetry')) ?? false;

  // Wire event listeners
  $('form-login').addEventListener('submit', handleLogin);
  $('btn-logout').addEventListener('click', handleLogout);
  $('btn-play').addEventListener('click', handlePlay);
  $('btn-repair').addEventListener('click', handleRepair);
  $('btn-settings-main').addEventListener('click', openSettings);
  $('link-settings').addEventListener('click', e => { e.preventDefault(); openSettings(); });
  $('btn-settings-back').addEventListener('click', backFromSettings);
  $('btn-settings-save').addEventListener('click', saveSettings);
  $('btn-clear-cache').addEventListener('click', async () => {
    await invoke('clear_asset_cache');
    $('lbl-cache-path').textContent = 'Cache cleared.';
  });
  $('link-register').addEventListener('click', e => {
    e.preventDefault();
    window.__TAURI__?.opener?.openUrl(state.serverUrl + '/register');
  });

  // Check server, then try auto-login
  await checkServerStatus();
  await tryAutoLogin();
}

document.addEventListener('DOMContentLoaded', init);
