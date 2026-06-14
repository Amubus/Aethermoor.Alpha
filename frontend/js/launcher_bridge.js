/**
 * Reads `#launcher_token=<jwt>` from the URL fragment (set by the Tauri
 * launcher's open_game_window command) and stores it in sessionStorage so
 * the existing api_client.js can pick it up transparently.
 *
 * The token never appears in server logs because URL fragments are not
 * sent to the server by the browser.
 */
(function () {
  const hash = window.location.hash;
  if (!hash) return;

  const match = hash.match(/[#&]launcher_token=([^&]+)/);
  if (!match) return;

  const token = decodeURIComponent(match[1]);
  sessionStorage.setItem('auth_token', token);

  // Clean the fragment from the address bar without triggering a reload
  try {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch (_) {}
})();
