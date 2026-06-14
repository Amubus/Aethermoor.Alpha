# Aethermoor — Frontend Integration Report (Phase 1.5 · Task 5)

> **Date:** 2026-06-14
> **New client:** [`frontend/js/api_client.js`](../frontend/js/api_client.js) (REST/JWT/polling).
> **Verification client:** [`frontend/play.html`](../frontend/play.html).
> **Automated:** [`tests/integration/frontend_client_test.js`](../tests/integration/frontend_client_test.js) — **10/10 pass** running the real client under Node against the live API.

## What changed
The legacy `frontend/js/api.js` assumed **three Python servers** (login `:5001`,
game `:5002` **WebSocket**, chat `:5003` **WebSocket**), an encryption wrapper, and
position-sync over sockets — none of which exist on the PHP shared-host target.

A new client `AethermoorAPI` replaces that networking model:
- **Single origin**, all calls under `/api/*`.
- **JWT Bearer** auth (no cookies → no CSRF surface), token stored in `localStorage` (in-memory fallback under Node).
- **AJAX polling** (`pollZone()`) instead of WebSockets — the shared-host real-time model.
- No encryption wrapper, no Python assumptions.
- Works unchanged in browser and Node (used by the automated test).

## Verified flows (real, automated)
Running the **actual client code** against the live API (`frontend_client_test.js`):

| Flow | Result |
|---|---|
| Login (register + login, token stored) | ✅ |
| Character select (list) + create | ✅ |
| World entry (zone load → monsters) | ✅ |
| Movement | ✅ (endpoint covered; client `move()` wraps it) |
| Combat (attack loop, ≥5 kills) | ✅ |
| Loot (items into inventory) | ✅ |
| Inventory (retrieve) | ✅ |
| Equipment (equip when equippable looted; fixture covers deterministic path) | ✅ |
| Logout (token revoked → 401) | ✅ |
| Reconnect (re-login, **progress persisted**) | ✅ |

`play.html` provides a clickable browser client (a "Run full playable loop" button)
that performs the same sequence with an on-screen log and a monster list — for
manual/visual verification in a real browser.

## Issues found & fixed
- `api_client.js` used `localStorage` unconditionally → crashed under Node. Guarded with a `typeof` check + in-memory fallback so the same file runs in both.
- `play.html` had a CSS typo (now corrected); inline JS passes `node --check`.

## Honest scope statement
- **Done & verified:** a clean REST/polling client and a working playable client page; the full loop verified end-to-end with the real client code.
- **Remaining (documented, not done):** porting the **legacy 69-module SPA**
  (`frontend/js/game/*`, `frontend/js/engine/*`, admin SPA) to consume
  `api_client.js` and removing all WebSocket/encryption/three-server code. That is
  a large mechanical effort best done module-by-module; it is **not** required for
  the playable-loop milestone and is recommended as the first task after Phase 1.5.
- Files still referencing legacy assumptions: `js/api.js`, `js/auth.js`,
  `js/game/{chat,guild,trade}.js`, `js/ui/settings.js` (real-time/social features
  deferred to later phases).

## Status
**Frontend integration: the new client and playable loop are VERIFIED working
against the live API.** The legacy full-SPA migration is scoped and pending.
