/**
 * AssetManager — runtime asset resolution for the Aethermoor game client.
 *
 * Resolution order:
 *   1. Server-side PNG (loaded from asset_manifest via /api/assets/manifest/client)
 *   2. SpriteGenerator procedural pixel art (window.SpriteGenerator)
 *   3. Named typed placeholder (never crashes the renderer)
 *
 * Usage:
 *   await window.AssetManager.init('/api');
 *   const canvas = window.AssetManager.resolve('skeleton_warrior', { direction: 'south' });
 *   const img    = await window.AssetManager.resolveImage('skeleton_warrior', 'monster');
 */
(function (global) {
    'use strict';

    // ─── Placeholder colours per entity type ──────────────────────────────────
    var PLACEHOLDER_COLORS = {
        missing_monster:     '#8B0000',   // dark red
        missing_npc:         '#B8860B',   // dark gold
        missing_item:        '#00008B',   // dark blue
        missing_equipment:   '#008B8B',   // teal
        missing_skill:       '#4B0082',   // indigo
        missing_environment: '#2F4F4F',   // dark slate grey
        missing_player:      '#556B2F',   // dark olive
        missing_default:     '#333333',
    };

    var PLACEHOLDER_SIZE = 32;

    // ─── Internal state ───────────────────────────────────────────────────────
    var _manifest       = {};     // { assetType: { contentKey: { path, ... } } }
    var _manifestVer    = '0';
    var _manifestTs     = 0;
    var _imgCache       = {};     // spriteId → HTMLImageElement (loaded PNG)
    var _pendingImgs    = {};     // spriteId → Promise<HTMLImageElement>
    var _placeholders   = {};     // named → OffscreenCanvas/HTMLCanvasElement
    var _apiBase        = '';
    var _initialized    = false;

    // ─── Public API ───────────────────────────────────────────────────────────
    var AssetManager = {

        /**
         * Initialise: fetch manifest and build placeholders.
         * @param {string} apiBase  e.g. '/api' or 'https://game.example.com/api'
         */
        init: async function (apiBase) {
            _apiBase = (apiBase || '/api').replace(/\/$/, '');
            _buildAllPlaceholders();
            await _fetchManifest();
            _initialized = true;
            console.info('[AssetManager] ready — manifest v' + _manifestVer + ', assets: ' + _countManifest());
        },

        /**
         * Synchronous resolve: returns a drawable canvas/image or placeholder.
         * Suitable for passing directly to ctx.drawImage().
         *
         * @param {string} spriteId    e.g. 'skeleton_warrior', 'item_health_potion'
         * @param {object} [options]   { direction, frame, entityType }
         * @returns {HTMLCanvasElement|HTMLImageElement}
         */
        resolve: function (spriteId, options) {
            if (!spriteId) return _placeholders['missing_default'];
            var opts = options || {};

            // 1. Cached PNG (already loaded)
            if (_imgCache[spriteId]) return _imgCache[spriteId];

            // 2. SpriteGenerator procedural art
            if (global.SpriteGenerator) {
                var generated = global.SpriteGenerator.resolveSprite(spriteId, opts);
                if (generated) return generated;
            }

            // 3. Typed placeholder
            return this.getPlaceholder(opts.entityType || _guessType(spriteId));
        },

        /**
         * Async resolve: prefers a server PNG if available, then procedural, then placeholder.
         * Triggers a background fetch of the PNG so future synchronous calls hit the cache.
         *
         * @param {string} spriteId
         * @param {string} [entityType]  'monster' | 'npc' | 'item' | 'equipment' | 'skill'
         * @returns {Promise<HTMLCanvasElement|HTMLImageElement>}
         */
        resolveImage: async function (spriteId, entityType) {
            if (!spriteId) return _placeholders['missing_default'];

            // Already loaded PNG
            if (_imgCache[spriteId]) return _imgCache[spriteId];

            // Server manifest lookup
            var path = _manifestPath(spriteId, entityType);
            if (path) {
                try {
                    return await _loadImage(spriteId, path);
                } catch (e) {
                    console.warn('[AssetManager] failed to load ' + path + ': ' + e.message);
                }
            }

            // SpriteGenerator
            if (global.SpriteGenerator) {
                var gen = global.SpriteGenerator.resolveSprite(spriteId, { entityType: entityType });
                if (gen) return gen;
            }

            return this.getPlaceholder(entityType || _guessType(spriteId));
        },

        /**
         * Preload a batch of entities.
         * @param {Array<{key: string, type: string}>} entities
         */
        preload: async function (entities) {
            if (!Array.isArray(entities)) return;
            var promises = entities.map(function (e) {
                return AssetManager.resolveImage(e.key || e.sprite_id, e.type || e.entity_type).catch(function () {});
            });
            await Promise.allSettled(promises);
        },

        /**
         * Returns a named placeholder canvas for the given entity type.
         * Never throws, never returns null.
         */
        getPlaceholder: function (entityType) {
            var key = 'missing_' + (entityType || 'default');
            return _placeholders[key] || _placeholders['missing_default'];
        },

        /**
         * Returns true if there is a published server-side PNG for this entity.
         */
        hasServerAsset: function (spriteId, entityType) {
            return !!_manifestPath(spriteId, entityType);
        },

        /**
         * Fetch full asset descriptor from the server for one entity.
         * Useful for admin UIs and runtime fallback type detection.
         *
         * @param {string} entityType
         * @param {string} entityKey
         * @returns {Promise<object>}
         */
        fetchEntityAsset: async function (entityType, entityKey) {
            var url = _apiBase + '/api/assets/' + encodeURIComponent(entityType) + '/' + encodeURIComponent(entityKey);
            var resp = await fetch(url);
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            var body = await resp.json();
            if (!body.ok) throw new Error(body.error ? body.error.message : 'API error');
            return body.data;
        },

        /** Returns the current manifest version string. */
        getManifestVersion: function () {
            return _manifestVer;
        },

        /**
         * Force-refresh the manifest from the server and clear the PNG cache.
         * Call after a patch/publish completes.
         */
        clearCache: async function () {
            _imgCache    = {};
            _pendingImgs = {};
            _manifest    = {};
            _manifestVer = '0';
            await _fetchManifest();
            console.info('[AssetManager] cache cleared, manifest v' + _manifestVer);
        },

        /** Returns true if init() has completed. */
        isReady: function () {
            return _initialized;
        },
    };

    // ─── Private helpers ──────────────────────────────────────────────────────

    async function _fetchManifest() {
        var urls = [
            _apiBase + '/api/assets/manifest/client',
            _apiBase + '/api/assets/manifest',
        ];
        for (var i = 0; i < urls.length; i++) {
            try {
                var resp = await fetch(urls[i]);
                if (!resp.ok) continue;
                var body = await resp.json();
                var data = body.data || body;
                if (data && (data.assets || data.version)) {
                    _manifest    = data.assets || {};
                    _manifestVer = String(data.version || '0');
                    _manifestTs  = data.generated_at || 0;
                    return;
                }
            } catch (e) {
                console.warn('[AssetManager] manifest fetch from ' + urls[i] + ' failed: ' + e.message);
            }
        }
        // No manifest available — all entities will use procedural/placeholder
        _manifest = {};
        console.warn('[AssetManager] no manifest available — all entities use procedural fallback');
    }

    /**
     * Find the relative path in the manifest for a spriteId.
     * Tries all manifest types in priority order.
     */
    function _manifestPath(spriteId, entityType) {
        if (!spriteId) return null;

        var typeMap = {
            monster:     'sprite',
            player:      'sprite',
            npc:         'npc_art',
            item:        'item_icon',
            equipment:   'equipment',
            skill:       'sprite',
            tile:        'tile',
            environment: 'sprite',
        };

        var guessedType = entityType ? typeMap[entityType] : null;
        var tryTypes = guessedType
            ? [guessedType, 'sprite', 'npc_art', 'item_icon', 'equipment']
            : ['sprite', 'npc_art', 'item_icon', 'equipment', 'tile'];

        for (var i = 0; i < tryTypes.length; i++) {
            var bucket = _manifest[tryTypes[i]];
            if (bucket && bucket[spriteId] && bucket[spriteId].path) {
                return bucket[spriteId].path;
            }
        }
        return null;
    }

    function _loadImage(spriteId, path) {
        if (_pendingImgs[spriteId]) return _pendingImgs[spriteId];

        _pendingImgs[spriteId] = new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () {
                _imgCache[spriteId] = img;
                delete _pendingImgs[spriteId];
                resolve(img);
            };
            img.onerror = function () {
                delete _pendingImgs[spriteId];
                reject(new Error('Image load failed: ' + path));
            };
            img.src = path;
        });

        return _pendingImgs[spriteId];
    }

    function _buildAllPlaceholders() {
        Object.keys(PLACEHOLDER_COLORS).forEach(function (key) {
            _placeholders[key] = _buildPlaceholder(key, PLACEHOLDER_COLORS[key]);
        });
    }

    function _buildPlaceholder(label, color) {
        var size = PLACEHOLDER_SIZE;
        var canvas = _createCanvas(size, size);
        var ctx    = canvas.getContext('2d');

        // Background
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, size, size);

        // Cross / question mark silhouette
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth   = 2;
        ctx.beginPath();
        ctx.moveTo(4, 4);   ctx.lineTo(size - 4, size - 4);
        ctx.moveTo(size - 4, 4); ctx.lineTo(4, size - 4);
        ctx.stroke();

        // Border
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth   = 1;
        ctx.strokeRect(1, 1, size - 2, size - 2);

        return canvas;
    }

    function _createCanvas(w, h) {
        if (typeof OffscreenCanvas !== 'undefined') {
            return new OffscreenCanvas(w, h);
        }
        var c = document.createElement('canvas');
        c.width  = w;
        c.height = h;
        return c;
    }

    function _guessType(spriteId) {
        if (!spriteId) return 'default';
        var id = spriteId.toLowerCase();
        if (/^(skeleton|zombie|demon|dragon|slime|beast|spider|ghost|elemental|golem|werewolf|monster)/.test(id)) return 'monster';
        if (/^(merchant|blacksmith|quest|innkeeper|guard|healer|npc|villager)/.test(id))                          return 'npc';
        if (/^(sword|axe|bow|staff|helm|armor|shield|ring|amulet|potion|scroll|gem|item)/.test(id))              return 'item';
        if (/^(skill|spell|fire|ice|holy|dark|poison|lightning|arrow|slash|strike)/.test(id))                    return 'skill';
        if (/^(tree|rock|chest|door|portal|ruin|barrel|crate|building|env)/.test(id))                           return 'environment';
        return 'default';
    }

    function _countManifest() {
        var n = 0;
        Object.keys(_manifest).forEach(function (t) { n += Object.keys(_manifest[t] || {}).length; });
        return n;
    }

    // ─── Export ───────────────────────────────────────────────────────────────
    global.AssetManager = AssetManager;

}(window));
