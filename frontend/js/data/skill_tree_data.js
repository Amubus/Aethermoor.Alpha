/**
 * SkillTreeData.js
 * Frontend data loader for the passive skill tree.
 * Handles loading, caching, BFS reachability, path finding, stat aggregation,
 * keystone conflict checking, and search indexing.
 */
class SkillTreeData {
    constructor() {
        this.passiveTree = null;
        this.keystones = null;
        this.jewels = null;
        this.classDefinitions = null;
        this.skillGemsExtended = null;
        this.nodeMap = new Map();
        this.connectionMap = new Map();
        this.searchIndex = new Map();
        this.classStartNodes = new Map();
        this.keystoneConflictMap = new Map();
        this.jewelSocketNodes = [];
        this.loaded = false;
    }

    async loadAll() {
        try {
            const [pt, ks, jw, cd, sge] = await Promise.all([
                this._fetchJSON('C:/world_data/skills/passive_tree.json'),
                this._fetchJSON('C:/world_data/skills/keystone_nodes.json'),
                this._fetchJSON('C:/world_data/skills/jewels.json'),
                this._fetchJSON('C:/world_data/skills/class_definitions.json'),
                this._fetchJSON('C:/world_data/skills/skill_gems_extended.json')
            ]);

            this.passiveTree = pt;
            this.keystones = ks;
            this.jewels = jw;
            this.classDefinitions = cd;
            this.skillGemsExtended = sge;

            this._buildMaps();
            this._buildSearchIndex();
            this._buildKeystoneConflictMap();
            this.loaded = true;
            console.log('[SkillTreeData] Loaded successfully');
            return true;
        } catch (err) {
            console.error('[SkillTreeData] Load failed:', err);
            return false;
        }
    }

    async _fetchJSON(url) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }

    _buildMaps() {
        this.nodeMap.clear();
        this.connectionMap.clear();
        this.classStartNodes.clear();
        this.jewelSocketNodes = [];

        if (!this.passiveTree || !this.passiveTree.nodes) return;

        for (const node of this.passiveTree.nodes) {
            this.nodeMap.set(node.id, node);

            if (node.is_start) {
                this.classStartNodes.set(node.class_only, node.id);
            }

            if (node.is_jewel_socket) {
                this.jewelSocketNodes.push(node.id);
            }
        }

        for (const [a, b] of this.passiveTree.connections) {
            if (!this.connectionMap.has(a)) this.connectionMap.set(a, []);
            if (!this.connectionMap.has(b)) this.connectionMap.set(b, []);
            this.connectionMap.get(a).push(b);
            this.connectionMap.get(b).push(a);
        }
    }

    _buildSearchIndex() {
        this.searchIndex.clear();
        if (!this.passiveTree || !this.passiveTree.nodes) return;

        for (const node of this.passiveTree.nodes) {
            const terms = [
                node.id || '',
                node.name || '',
                node.type || '',
                ...(node.stats || []),
                node.class_only || ''
            ].join(' ').toLowerCase().split(/\s+/);

            for (const term of terms) {
                if (!term) continue;
                if (!this.searchIndex.has(term)) {
                    this.searchIndex.set(term, []);
                }
                this.searchIndex.get(term).push(node.id);
            }
        }
    }

    _buildKeystoneConflictMap() {
        this.keystoneConflictMap.clear();
        if (!this.keystones || !this.keystones.keystones) return;

        for (const ks of this.keystones.keystones) {
            if (ks.excludes && Array.isArray(ks.excludes)) {
                for (const otherId of ks.excludes) {
                    if (!this.keystoneConflictMap.has(ks.id)) {
                        this.keystoneConflictMap.set(ks.id, new Set());
                    }
                    if (!this.keystoneConflictMap.has(otherId)) {
                        this.keystoneConflictMap.set(otherId, new Set());
                    }
                    this.keystoneConflictMap.get(ks.id).add(otherId);
                    this.keystoneConflictMap.get(otherId).add(ks.id);
                }
            }
        }
    }

    getNode(nodeId) {
        return this.nodeMap.get(nodeId) || null;
    }

    getNodesByClass(className) {
        if (!this.passiveTree || !this.passiveTree.nodes) return [];
        return this.passiveTree.nodes.filter(n => n.class_only === className);
    }

    getClassStartNode(className) {
        return this.classStartNodes.get(className) || null;
    }

    getConnections(nodeId) {
        const idx = this._nodeIdToIndex(nodeId);
        if (idx === null || !this.connectionMap.has(idx)) return [];
        return this.connectionMap.get(idx).map(i => this._indexToNodeId(i));
    }

    getJewelSocketNodes() {
        return [...this.jewelSocketNodes];
    }

    getStartNodeForClass(className) {
        if (!this.passiveTree || !this.passiveTree.classes) return null;
        const cls = this.passiveTree.classes[className];
        if (!cls) return null;
        return cls.start_node || null;
    }

    getClassTreeStats(className) {
        if (!this.passiveTree || !this.passiveTree.classes) return null;
        return this.passiveTree.classes[className] || null;
    }

    getAllKeystones() {
        return this.keystones ? this.keystones.keystones : [];
    }

    getKeystone(ksId) {
        if (!this.keystones || !this.keystones.keystones) return null;
        return this.keystones.keystones.find(k => k.id === ksId) || null;
    }

    getKeystonesByCategory(category) {
        if (!this.keystones || !this.keystones.keystones) return [];
        return this.keystones.keystones.filter(k => k.category === category);
    }

    checkKeystoneConflict(ksId1, ksId2) {
        const conflicts = this.keystoneConflictMap.get(ksId1);
        return conflicts ? conflicts.has(ksId2) : false;
    }

    getKeystoneConflicts(ksId) {
        const conflicts = this.keystoneConflictMap.get(ksId);
        return conflicts ? [...conflicts] : [];
    }

    getJewels() {
        return this.jewels ? this.jewels.jewels : [];
    }

    getJewelById(id) {
        if (!this.jewels || !this.jewels.jewels) return null;
        return this.jewels.jewels.find(j => j.id === id) || null;
    }

    getJewelTypes() {
        return this.jewels ? this.jewels.jewel_types : [];
    }

    getJewelCombinations() {
        return this.jewels ? this.jewels.jewel_combinations : [];
    }

    getClassDefinitions() {
        return this.classDefinitions ? this.classDefinitions.classes : {};
    }

    getClassDefinition(className) {
        if (!this.classDefinitions || !this.classDefinitions.classes) return null;
        return this.classDefinitions.classes[className] || null;
    }

    getDualClassMatrix() {
        return this.classDefinitions ? this.classDefinitions.dual_class_matrix : {};
    }

    getAscendanciesForClass(className) {
        if (!this.classDefinitions || !this.classDefinitions.ascendancies) return [];
        return this.classDefinitions.ascendancies[className] || [];
    }

    getAscendancyNodes(ascId) {
        if (!this.classDefinitions || !this.classDefinitions.ascendancy_nodes) return [];
        return this.classDefinitions.ascendancy_nodes[ascId] || [];
    }

    getSkillGemsExtended() {
        return this.skillGemsExtended || {};
    }

    searchNodes(query, className = null) {
        if (!query || query.length < 2) return [];
        const terms = query.toLowerCase().split(/\s+/);
        const resultSet = new Set();

        for (const term of terms) {
            const matches = this.searchIndex.get(term);
            if (matches) {
                for (const nodeId of matches) {
                    resultSet.add(nodeId);
                }
            }
        }

        let results = [...resultSet].map(id => this.getNode(id)).filter(Boolean);

        if (className) {
            results = results.filter(n => n.class_only === className);
        }

        return results;
    }

    /**
     * BFS reachability: Find all nodes reachable from a given start node
     * within the passive tree, optionally restricted by class.
     * @param {string} startNodeId - Starting node ID
     * @param {Set|string[]} allocatedNodes - Already-allocated node IDs
     * @param {string|null} className - Optional class restriction
     * @returns {string[]} Array of reachable node IDs
     */
    findReachableNodes(startNodeId, allocatedNodes = new Set(), className = null) {
        if (!startNodeId || !this.connectionMap) return [];

        const startIdx = this._nodeIdToIndex(startNodeId);
        if (startIdx === null) return [];

        const visited = new Set();
        const queue = [startIdx];
        const nodeIdSet = allocatedNodes instanceof Set ? allocatedNodes : new Set(allocatedNodes);

        while (queue.length > 0) {
            const current = queue.shift();
            if (visited.has(current)) continue;
            visited.add(current);

            const neighbors = this.connectionMap.get(current) || [];
            for (const neighbor of neighbors) {
                if (visited.has(neighbor)) continue;
                const neighborId = this._indexToNodeId(neighbor);
                if (neighborId && !nodeIdSet.has(neighborId)) {
                    const neighborNode = this.getNode(neighborId);
                    if (neighborNode) {
                        if (className && neighborNode.class_only && neighborNode.class_only !== className) {
                            continue;
                        }
                    }
                    visited.add(neighbor);
                    queue.push(neighbor);
                }
            }
        }

        return [...visited].map(i => this._indexToNodeId(i)).filter(Boolean);
    }

    /**
     * BFS path finding: Find the shortest path between two nodes.
     * @param {string} fromId - Start node ID
     * @param {string} toId - Target node ID
     * @returns {string[]|null} Array of node IDs forming the path, or null if no path
     */
    findPath(fromId, toId) {
        if (!fromId || !toId || !this.connectionMap) return null;

        const fromIdx = this._nodeIdToIndex(fromId);
        const toIdx = this._nodeIdToIndex(toId);
        if (fromIdx === null || toIdx === null) return null;

        if (fromIdx === toIdx) return [fromId];

        const visited = new Set([fromIdx]);
        const parent = new Map([[fromIdx, null]]);
        const queue = [fromIdx];

        while (queue.length > 0) {
            const current = queue.shift();

            if (current === toIdx) {
                const path = [];
                let idx = toIdx;
                while (idx !== null) {
                    path.unshift(this._indexToNodeId(idx));
                    idx = parent.get(idx);
                }
                return path;
            }

            const neighbors = this.connectionMap.get(current) || [];
            for (const neighbor of neighbors) {
                if (visited.has(neighbor)) continue;
                visited.add(neighbor);
                parent.set(neighbor, current);
                queue.push(neighbor);
            }
        }

        return null;
    }

    /**
     * Find the path between two allocated nodes (through the tree).
     * Returns the intermediate nodes that would need to be allocated.
     * @param {string} fromId - Start node ID
     * @param {string} toId - Target node ID
     * @param {Set|string[]} allocatedNodes - Already-allocated nodes
     * @returns {string[]|null} Path excluding already-allocated nodes
     */
    findPathBetweenAllocated(fromId, toId, allocatedNodes) {
        const fullPath = this.findPath(fromId, toId);
        if (!fullPath) return null;

        const nodeIdSet = allocatedNodes instanceof Set ? allocatedNodes : new Set(allocatedNodes);
        return fullPath.filter(id => !nodeIdSet.has(id));
    }

    /**
     * Aggregate all stats from a set of allocated nodes.
     * @param {string[]} nodeIds - Array of node IDs
     * @returns {object} Aggregated stats
     */
    aggregateStats(nodeIds) {
        const stats = {
            strength: 0, dexterity: 0, intelligence: 0,
            max_hp: 0, max_mana: 0, hp_regen: 0, mana_regen: 0,
            armor: 0, evasion: 0, energy_shield: 0,
            attack_damage: 0, spell_damage: 0, minion_damage: 0,
            attack_speed: 0, cast_speed: 0,
            crit_chance: 0, crit_multi: 0,
            physical_damage: 0, fire_damage: 0, cold_damage: 0, lightning_damage: 0, chaos_damage: 0,
            move_speed: 0, projectile_damage: 0, projectile_speed: 0,
            life_leech: 0, mana_leech: 0,
            all_resistances: 0, fire_resist: 0, cold_resist: 0, lightning_resist: 0, chaos_resist: 0,
            healing_power: 0, minion_life: 0, minion_speed: 0,
            _keystones: [], _notables: [], _nodes_count: 0
        };

        for (const id of nodeIds) {
            const node = this.getNode(id);
            if (!node) continue;

            stats._nodes_count++;
            if (node.type === 'keystone') {
                stats._keystones.push(node.id);
            }
            if (node.type === 'notable') {
                stats._notables.push(node.id);
            }

            if (node.stats && Array.isArray(node.stats)) {
                for (const stat of node.stats) {
                    this._parseAndAccumulateStat(stats, stat);
                }
            }
        }

        return stats;
    }

    _parseAndAccumulateStat(stats, statString) {
        if (!statString || typeof statString !== 'string') return;

        const lower = statString.toLowerCase();

        const patterns = [
            [/^\+(\d+) strength$/, 'strength'],
            [/^\+(\d+) dexterity$/, 'dexterity'],
            [/^\+(\d+) intelligence$/, 'intelligence'],
            [/^\+(\d+) max hp$/, 'max_hp'],
            [/^\+(\d+) max mana$/, 'max_mana'],
            [/^\+(\d+(?:\.\d+)?)%? life ?reg(en)?$/, 'hp_regen'],
            [/^\+(\d+(?:\.\d+)?)%? mana ?reg(en)?$/, 'mana_regen'],
            [/^\+(\d+) armor$/, 'armor'],
            [/^\+(\d+)%? evasion$/, 'evasion'],
            [/^\+(\d+) energy ?shield$/, 'energy_shield'],
            [/^\+(\d+)%? (?:attack|physical) ?damage$/, 'attack_damage'],
            [/^\+(\d+)%? spell ?damage$/, 'spell_damage'],
            [/^\+(\d+)%? minion ?damage$/, 'minion_damage'],
            [/^\+(\d+)%? attack ?speed$/, 'attack_speed'],
            [/^\+(\d+)%? cast ?speed$/, 'cast_speed'],
            [/^\+(\d+)%? crit(?:ical)? ?chance$/, 'crit_chance'],
            [/^\+(\d+)%? crit(?:ical)? ?multi(plier)?$/, 'crit_multi'],
            [/^\+(\d+)%? fire ?damage$/, 'fire_damage'],
            [/^\+(\d+)%? cold ?damage$/, 'cold_damage'],
            [/^\+(\d+)%? lightning ?damage$/, 'lightning_damage'],
            [/^\+(\d+)%? chaos ?damage$/, 'chaos_damage'],
            [/^\+(\d+)%? (?:physical|phys) ?damage$/, 'physical_damage'],
            [/^\+(\d+)%? movement ?speed$/, 'move_speed'],
            [/^\+(\d+)%? projectile ?damage$/, 'projectile_damage'],
            [/^\+(\d+)%? (?:life|mana) ?leech$/, 'life_leech'],
            [/^\+(\d+)%? all ?resistance$/, 'all_resistances'],
            [/^\+(\d+)%? fire ?resistance$/, 'fire_resist'],
            [/^\+(\d+)%? cold ?resistance$/, 'cold_resist'],
            [/^\+(\d+)%? lightning ?resistance$/, 'lightning_resist'],
            [/^\+(\d+)%? (?:healing|hp ?regen) ?power$/, 'healing_power'],
            [/^\+(\d+)%? minion ?life$/, 'minion_life'],
            [/^\+(\d+)%? minion ?speed$/, 'minion_speed'],
        ];

        for (const [regex, key] of patterns) {
            const match = lower.match(regex);
            if (match) {
                const val = parseFloat(match[1]);
                if (Array.isArray(stats[key])) {
                    stats[key].push(val);
                } else {
                    stats[key] = (stats[key] || 0) + val;
                }
                return;
            }
        }
    }

    /**
     * Get a preview of what stats would be added if we allocate a path.
     * @param {string[]} pathNodeIds - Path nodes to preview
     * @param {object} currentStats - Current aggregated stats
     * @returns {object} Stats that would be added
     */
    previewAllocatedPath(pathNodeIds, currentStats = {}) {
        const pathStats = this.aggregateStats(pathNodeIds);
        const preview = {};

        for (const key of Object.keys(pathStats)) {
            if (key.startsWith('_')) continue;
            if (typeof pathStats[key] === 'number') {
                preview[key] = pathStats[key];
            }
        }

        return preview;
    }

    _nodeIdToIndex(nodeId) {
        if (!this.passiveTree || !this.passiveTree.nodes) return null;
        const idx = this.passiveTree.nodes.findIndex(n => n.id === nodeId);
        return idx >= 0 ? idx : null;
    }

    _indexToNodeId(idx) {
        if (!this.passiveTree || !this.passiveTree.nodes) return null;
        return this.passiveTree.nodes[idx] ? this.passiveTree.nodes[idx].id : null;
    }

    getPassiveTreeVersion() {
        return this.passiveTree ? this.passiveTree.version : null;
    }

    getTotalNodes() {
        return this.passiveTree ? this.passiveTree.total_nodes : 0;
    }

    getClasses() {
        return this.passiveTree ? Object.keys(this.passiveTree.classes || {}) : [];
    }

    isLoaded() {
        return this.loaded;
    }
}

window.SkillTreeData = SkillTreeData;