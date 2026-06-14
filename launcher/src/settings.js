/**
 * SettingsManager — persistent key/value store backed by tauri-plugin-store.
 * Falls back to localStorage when running outside Tauri (browser dev mode).
 */

const invoke = (cmd, args) => window.__TAURI__?.core?.invoke(cmd, args);

export class SettingsManager {
  constructor(storeName = 'launcher-settings.json') {
    this._store = storeName;
    this._ready = false;
  }

  async _ensure() {
    if (this._ready) return;
    if (invoke) {
      try {
        await invoke('plugin:store|load', { path: this._store });
      } catch (_) {}
    }
    this._ready = true;
  }

  async get(key) {
    await this._ensure();
    if (invoke) {
      try {
        return await invoke('plugin:store|get', { path: this._store, key });
      } catch (_) {}
    }
    const raw = localStorage.getItem('am_' + key);
    return raw === null ? null : JSON.parse(raw);
  }

  async set(key, value) {
    await this._ensure();
    if (invoke) {
      try {
        if (value === null || value === undefined) {
          await invoke('plugin:store|delete', { path: this._store, key });
        } else {
          await invoke('plugin:store|set', { path: this._store, key, value });
        }
        await invoke('plugin:store|save', { path: this._store });
        return;
      } catch (_) {}
    }
    if (value === null || value === undefined) {
      localStorage.removeItem('am_' + key);
    } else {
      localStorage.setItem('am_' + key, JSON.stringify(value));
    }
  }
}
