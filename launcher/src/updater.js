/**
 * AssetUpdater — incremental asset synchronisation.
 *
 * Fetches the server's asset manifest, compares each entry against the
 * local Tauri cache (SHA-256), and downloads only missing or changed files.
 */

const invoke = (cmd, args) =>
  window.__TAURI__?.core?.invoke(cmd, args) ?? Promise.reject('Not in Tauri');

export class AssetUpdater {
  constructor(serverUrl, jwt) {
    this.serverUrl = (serverUrl ?? 'https://aethermoor.tech').replace(/\/$/, '');
    this.jwt       = jwt;
  }

  /**
   * Run the sync pass.
   *
   * @param {object}   opts
   * @param {boolean}  opts.forceAll   - If true, skip cache check (repair mode)
   * @param {Function} opts.onProgress - (percent: number, detail: string) => void
   * @returns {{ downloaded: number, verified: number, failed: string[] }}
   */
  async sync({ forceAll = false, onProgress } = {}) {
    const progress = onProgress ?? (() => {});

    // 1. Fetch manifest from server
    progress(2, 'Fetching asset manifest…');
    const manifest = await this._fetchManifest();

    if (!manifest.length) {
      progress(100, 'No published assets.');
      return { downloaded: 0, verified: 0, failed: [] };
    }

    // 2. Determine which entries need downloading
    progress(10, 'Checking local cache…');
    const toDownload = await this._diffManifest(manifest, forceAll, progress);

    if (!toDownload.length) {
      progress(100, `All ${manifest.length} asset(s) up to date.`);
      return { downloaded: 0, verified: manifest.length, failed: [] };
    }

    // 3. Download each missing/changed asset
    const failed = [];
    for (let i = 0; i < toDownload.length; i++) {
      const entry = toDownload[i];
      const pct   = 20 + Math.round((i / toDownload.length) * 75);
      progress(pct, `Downloading ${entry.content_key} (${i + 1}/${toDownload.length})…`);

      try {
        await this._downloadEntry(entry);
      } catch (err) {
        console.error('Download failed for', entry.content_key, err);
        failed.push(entry.content_key);
      }
    }

    progress(100, failed.length ? `${failed.length} file(s) failed.` : 'Sync complete.');

    return {
      downloaded: toDownload.length - failed.length,
      verified:   manifest.length - toDownload.length,
      failed,
    };
  }

  // ── Private ───────────────────────────────────────────────────────────────

  async _fetchManifest() {
    const headers = { 'Content-Type': 'application/json' };
    if (this.jwt) headers['Authorization'] = 'Bearer ' + this.jwt;

    const res = await fetch(this.serverUrl + '/api/launcher/manifest', { headers });
    if (!res.ok) throw new Error('Manifest HTTP ' + res.status);

    const body = await res.json();
    if (!body.ok) throw new Error(body.error ?? 'Manifest error');

    return body.data?.assets ?? [];
  }

  async _diffManifest(manifest, forceAll, progress) {
    const toDownload = [];

    for (let i = 0; i < manifest.length; i++) {
      const entry = manifest[i];
      progress(
        10 + Math.round((i / manifest.length) * 10),
        `Checking ${entry.content_key}…`,
      );

      const needsDownload = forceAll
        ? true
        : !(await invoke('asset_is_cached', {
            relativePath: entry.path,
            checksum:     entry.checksum,
          }).catch(() => false));

      if (needsDownload) toDownload.push(entry);
    }

    return toDownload;
  }

  async _downloadEntry(entry) {
    if (!entry.download_url) {
      throw new Error('No download_url for ' + entry.content_key);
    }

    // Resolve the local destination path
    const destPath = await invoke('asset_local_path', { relativePath: entry.path });

    // Download
    await invoke('download_file', { url: entry.download_url, destPath });

    // Verify checksum after download
    const ok = await invoke('verify_file_checksum', {
      path:     destPath,
      expected: entry.checksum,
    });

    if (!ok) {
      // Remove corrupted file so it retries next launch
      throw new Error('Checksum mismatch after download for ' + entry.content_key);
    }
  }
}
