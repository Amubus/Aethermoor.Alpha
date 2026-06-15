/**
 * Aethermoor - Phase 3 Skill Tree UI
 * 
 * Full passive skill tree with zoomable/pannable canvas, node allocation,
 * jewel socket management, stat tracking, respec preview, search, and minimap.
 * 
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class SkillTreeUI {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.nodes = [];
    this.connections = [];
    this.allocatedNodes = new Set();
    this.jewelSockets = [];
    this.insertedJewels = {};
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.hoveredNode = null;
    this.previewAllocations = new Set();
    this.selectedClass = '';
    this.searchTerm = '';
    this.searchResults = [];
    this.pathToNode = [];
    this.respecMode = false;
    this.pendingAllocations = [];
    this.totalStats = {};
    this.jewelSynergies = [];
    this._undoStack = [];
    this._isInitialized = false;
    this._animFrame = null;
    this._lastRenderTime = 0;
    this._treeBounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    this._nodeMap = new Map();
    this._adjacencyList = new Map();
    this._classStartPositions = {};
  }

  /** Load skill data from the server join response */
  loadData(skills) {
    if (!skills) return;
    this._serverSkills = skills;
    // Apply allocated nodes from server state
    const learned = Array.isArray(skills) ? skills : (skills.learned || []);
    this.allocatedNodes = new Set(learned.map(s => s.skill_key || s));
    // If tree is already rendered, refresh it
    if (this._isInitialized) this._requestRender?.();
  }

  /** Return serialisable skill state for auto-save */
  getState() {
    return {
      allocated: Array.from(this.allocatedNodes),
      jewels: this.insertedJewels
    };
  }

  /**
   * Initialize the skill tree panel. Sets up canvas, loads data, binds events.
   * Called once when the panel is first opened.
   */
  async init() {
    if (this._isInitialized) return;

    this.canvas = document.getElementById('skill-tree-canvas');
    if (!this.canvas) {
      console.error('[SkillTreeUI] Canvas element #skill-tree-canvas not found');
      return;
    }

    this.ctx = this.canvas.getContext('2d');
    this._resizeCanvas();

    this.minimapCanvas = document.getElementById('skill-tree-minimap');
    if (this.minimapCanvas) {
      this.minimapCtx = this.minimapCanvas.getContext('2d');
    }

    this._bindEvents();
    this._bindUIControls();

    try {
      await this._loadTreeData();
    } catch (err) {
      console.error('[SkillTreeUI] Failed to load tree data:', err);
      this._showError('Failed to load skill tree data.');
    }

    this._isInitialized = true;
    this._startRenderLoop();
  }

  /**
   * Resize canvas to match its display size for crisp rendering.
   */
  _resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this._displayWidth = rect.width;
    this._displayHeight = rect.height;
  }

  /**
   * Bind mouse/touch events on the canvas for pan, zoom, click, hover.
   */
  _bindEvents() {
    this.canvas.addEventListener('mousedown', (e) => this._handleMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this._handleMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this._handleMouseUp(e));
    this.canvas.addEventListener('mouseleave', (e) => this._handleMouseLeave(e));
    this.canvas.addEventListener('wheel', (e) => this._handleWheel(e), { passive: false });
    this.canvas.addEventListener('click', (e) => this._handleClick(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('resize', () => this._resizeCanvas());
  }

  /**
   * Bind UI controls: zoom buttons, class filter, search, respec, undo.
   */
  _bindUIControls() {
    const zoomIn = document.getElementById('skill-tree-zoom-in');
    const zoomOut = document.getElementById('skill-tree-zoom-out');
    const resetView = document.getElementById('skill-tree-reset-view');
    const respecBtn = document.getElementById('respec-btn');
    const undoBtn = document.getElementById('skill-tree-undo');
    const searchInput = document.getElementById('skill-tree-search');
    const classFilter = document.getElementById('skill-tree-class-filter');

    if (zoomIn) zoomIn.addEventListener('click', () => this._zoomBy(0.2));
    if (zoomOut) zoomOut.addEventListener('click', () => this._zoomBy(-0.2));
    if (resetView) resetView.addEventListener('click', () => this.resetView());
    if (respecBtn) respecBtn.addEventListener('click', () => this._toggleRespecMode());
    if (undoBtn) undoBtn.addEventListener('click', () => this._undoLastAllocation());

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchTerm = e.target.value.toLowerCase().trim();
        this._searchNodes(this.searchTerm);
        this.render();
      });
    }

    if (classFilter) {
      classFilter.addEventListener('change', (e) => {
        this.selectedClass = e.target.value;
        this.resetView();
        this.render();
      });
    }

    const jewelBtn = document.getElementById('jewel-socket-btn');
    if (jewelBtn) {
      jewelBtn.addEventListener('click', () => this._showJewelOverview());
    }
  }

  /**
   * Load passive tree data from the server. Falls back to GameState if available.
   * Builds adjacency list and node map for fast lookups.
   */
  async _loadTreeData() {
    let treeData = null;
    let playerSkills = null;

    if (window.GameAPI) {
      try {
        treeData = await window.GameAPI.getSkillTree();
      } catch (err) {
        console.warn('[SkillTreeUI] GameAPI.getSkillTree failed:', err);
      }
      try {
        playerSkills = await window.GameAPI.getSkills();
      } catch (err) {
        console.warn('[SkillTreeUI] GameAPI.getSkills failed:', err);
      }
    }

    if (!treeData && window.GameState?.player?.skillTree) {
      treeData = window.GameState.player.skillTree;
    }

    if (!treeData) {
      console.warn('[SkillTreeUI] No skill tree data available, using empty tree');
      treeData = { nodes: [], connections: [], classes: {} };
    }

    this.nodes = treeData.nodes || [];
    this.connections = treeData.connections || [];
    this._classStartPositions = treeData.classes || {};

    this.allocatedNodes = new Set(playerSkills?.allocated_nodes || []);
    this.insertedJewels = {};
    if (playerSkills?.inserted_jewels) {
      for (const j of playerSkills.inserted_jewels) {
        this.insertedJewels[j.socket_node_id] = j.jewel_data;
      }
    }

    this.skillPoints = playerSkills?.skill_points ?? 0;
    this.ascendancyPoints = playerSkills?.ascendancy_points ?? 0;
    this.totalStats = {};

    this.pendingAllocations = [];
    this._undoStack = [];

    this._buildNodeMap();
    this._buildAdjacencyList();
    this._computeTreeBounds();
    this._identifyJewelSockets();
    this._computeJewelSynergies();
    this._updateStatSummary();
    this._updateSkillPointDisplay();

    if (this.selectedClass) {
      this.resetView();
    }
  }

  /**
   * Build a Map of nodeId -> node for O(1) lookups.
   */
  _buildNodeMap() {
    this._nodeMap.clear();
    for (const node of this.nodes) {
      this._nodeMap.set(node.id, node);
    }
  }

  /**
   * Build adjacency list from connections for reachability checks.
   * Each connection is [nodeA, nodeB] so we add edges in both directions.
   */
  _buildAdjacencyList() {
    this._adjacencyList.clear();
    for (const node of this.nodes) {
      this._adjacencyList.set(node.id, []);
    }
    for (const conn of this.connections) {
      const [a, b] = Array.isArray(conn) ? conn : [conn.from, conn.to];
      if (this._adjacencyList.has(a)) this._adjacencyList.get(a).push(b);
      if (this._adjacencyList.has(b)) this._adjacencyList.get(b).push(a);
    }
  }

  /**
   * Compute the bounding box of the entire tree for minimap and reset view.
   */
  _computeTreeBounds() {
    if (this.nodes.length === 0) {
      this._treeBounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const node of this.nodes) {
      if (node.x < minX) minX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.x > maxX) maxX = node.x;
      if (node.y > maxY) maxY = node.y;
    }
    const padding = 200;
    this._treeBounds = {
      minX: minX - padding,
      minY: minY - padding,
      maxX: maxX + padding,
      maxY: maxY + padding
    };
  }

  /**
   * Identify all jewel socket nodes from the node list.
   */
  _identifyJewelSockets() {
    this.jewelSockets = this.nodes.filter(n => n.type === 'jewel_socket');
  }

  /**
   * Compute jewel synergies: when multiple jewels of the same type or
   * complementary types are socketed near each other, bonus stats apply.
   */
  _computeJewelSynergies() {
    this.jewelSynergies = [];
    const socketIds = Object.keys(this.insertedJewels);
    if (socketIds.length < 2) return;

    for (let i = 0; i < socketIds.length; i++) {
      for (let j = i + 1; j < socketIds.length; j++) {
        const jewelA = this.insertedJewels[socketIds[i]];
        const jewelB = this.insertedJewels[socketIds[j]];
        if (!jewelA || !jewelB) continue;

        if (jewelA.type === jewelB.type) {
          this.jewelSynergies.push({
            type: 'matching',
            jewelType: jewelA.type,
            sockets: [socketIds[i], socketIds[j]],
            bonus: jewelA.synergyBonus || { allStats: 5 }
          });
        }

        if (this._areJewelsComplementary(jewelA, jewelB)) {
          this.jewelSynergies.push({
            type: 'complementary',
            jewelType: `${jewelA.type}/${jewelB.type}`,
            sockets: [socketIds[i], socketIds[j]],
            bonus: jewelA.complementaryBonus || jewelB.complementaryBonus || { damage: 10 }
          });
        }
      }
    }
  }

  /**
   * Check if two jewel types are complementary (e.g., fire + cold = elemental).
   */
  _areJewelsComplementary(a, b) {
    const pairs = [
      ['fire', 'cold'], ['fire', 'lightning'], ['cold', 'lightning'],
      ['physical', 'chaos'], ['life', 'mana'], ['strength', 'intelligence'],
      ['dexterity', 'strength'], ['dexterity', 'intelligence']
    ];
    return pairs.some(([x, y]) =>
      (a.type === x && b.type === y) || (a.type === y && b.type === x)
    );
  }

  /**
   * Start the render loop using requestAnimationFrame for smooth rendering.
   * Only re-renders if enough time has passed (throttled to ~30fps for canvas).
   */
  _startRenderLoop() {
    const loop = (time) => {
      if (time - this._lastRenderTime > 33) {
        this.render();
        this._lastRenderTime = time;
      }
      this._animFrame = requestAnimationFrame(loop);
    };
    this._animFrame = requestAnimationFrame(loop);
  }

  /**
   * Convert screen coordinates to world coordinates using the current camera.
   */
  _screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left - this.camera.x) / this.camera.zoom,
      y: (sy - rect.top - this.camera.y) / this.camera.zoom
    };
  }

  /**
   * Convert world coordinates to screen coordinates.
   */
  _worldToWorld(wx, wy) {
    return {
      x: wx * this.camera.zoom + this.camera.x,
      y: wy * this.camera.zoom + this.camera.y
    };
  }

  /**
   * Find the node at the given screen position, or null if none.
   */
  _getNodeAtPosition(sx, sy) {
    const world = this._screenToWorld(sx, sy);
    const hitRadius = 18 / this.camera.zoom;

    for (const node of this.nodes) {
      const dx = world.x - node.x;
      const dy = world.y - node.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radius = this._getNodeRadius(node) / this.camera.zoom;
      if (dist <= Math.max(hitRadius, radius + 4)) {
        return node;
      }
    }
    return null;
  }

  /**
   * Get the visual radius of a node based on its type.
   */
  _getNodeRadius(node) {
    switch (node.type) {
      case 'keystone': return 22;
      case 'notable': return 16;
      case 'jewel_socket': return 14;
      default: return 10;
    }
  }

  // ============================================================
  // Event Handlers
  // ============================================================

  _handleMouseDown(e) {
    if (e.button === 0) {
      this.isDragging = true;
      this.dragStart = { x: e.clientX - this.camera.x, y: e.clientY - this.camera.y };
      this.canvas.style.cursor = 'grabbing';
    }
  }

  _handleMouseMove(e) {
    if (this.isDragging) {
      this.camera.x = e.clientX - this.dragStart.x;
      this.camera.y = e.clientY - this.dragStart.y;
      return;
    }

    const node = this._getNodeAtPosition(e.clientX, e.clientY);
    if (node !== this.hoveredNode) {
      this.hoveredNode = node;
      if (node) {
        this._showNodeTooltip(node, e.clientX, e.clientY);
        if (this.allocatedNodes.size > 0) {
          this.pathToNode = this._findPathToNode(node.id);
        }
      } else {
        this._hideTooltip();
        this.pathToNode = [];
      }
    }
  }

  _handleMouseUp(e) {
    this.isDragging = false;
    this.canvas.style.cursor = 'default';
  }

  _handleMouseLeave(e) {
    this.isDragging = false;
    this.hoveredNode = null;
    this._hideTooltip();
    this.pathToNode = [];
  }

  _handleWheel(e) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    this._zoomAt(delta, e.clientX, e.clientY);
  }

  _handleClick(e) {
    if (this.isDragging) return;

    const node = this._getNodeAtPosition(e.clientX, e.clientY);
    if (!node) return;

    if (this.respecMode) {
      this._handleRespecClick(node);
      return;
    }

    if (node.type === 'jewel_socket') {
      this._handleJewelSocketClick(node);
      return;
    }

    this._handleNodeAllocation(node);
  }

  /**
   * Handle allocating a normal/notable/keystone node.
   * Checks reachability, skill points, and sends to server.
   */
  _handleNodeAllocation(node) {
    if (this.allocatedNodes.has(node.id)) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Node already allocated.', 'info');
      }
      return;
    }

    const playerSP = window.GameState?.player?.skillPoints ?? 0;
    const usedSP = this.allocatedNodes.size + this.pendingAllocations.length;
    const availableSP = playerSP - usedSP;

    if (availableSP <= 0) {
      if (window.NotificationManager) {
        window.NotificationManager.show('No skill points available.', 'warning');
      }
      return;
    }

    if (!this.isNodeReachable(node.id)) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Node is not reachable from allocated nodes.', 'warning');
      }
      return;
    }

    this.allocatedNodes.add(node.id);
    this.pendingAllocations.push(node.id);
    this._undoStack.push({ action: 'allocate', nodeId: node.id });

    this._applyNodeStats(node);
    this._updateStatSummary();
    this._updateSkillPointDisplay();

    if (window.GameAPI) {
      window.GameAPI.allocateSkill({ characterId: window.GameAPI.characterId, nodeId: node.id }).catch(err => {
        console.error('[SkillTreeUI] Failed to allocate node:', err);
        this.allocatedNodes.delete(node.id);
        this.pendingAllocations.pop();
        this._undoStack.pop();
        if (window.NotificationManager) {
          window.NotificationManager.show('Failed to allocate node. Changes reverted.', 'error');
        }
      });
    }

    if (window.NotificationManager) {
      const stats = this._formatNodeStats(node);
      window.NotificationManager.show(`Allocated: ${node.name || 'Node'} (${stats})`, 'success');
    }
  }

  /**
   * Handle clicking a node while in respec mode.
   * Toggles the node in the preview set.
   */
  _handleRespecClick(node) {
    if (!this.allocatedNodes.has(node.id)) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Only allocated nodes can be refunded.', 'warning');
      }
      return;
    }

    if (this.previewAllocations.has(node.id)) {
      this.previewAllocations.delete(node.id);
    } else {
      this.previewAllocations.add(node.id);
    }
    this._updateRespecPreview();
  }

  /**
   * Handle clicking a jewel socket node. Opens jewel insertion dialog
   * if empty, or removal confirmation if a jewel is inserted.
   */
  _handleJewelSocketClick(node) {
    const socketId = node.id;
    const existingJewel = this.insertedJewels[socketId];

    if (existingJewel) {
      this._showJewelRemovalDialog(socketId, existingJewel);
    } else {
      this._showJewelInsertionDialog(socketId, node);
    }
  }

  // ============================================================
  // Reachability / Pathfinding
  // ============================================================

  /**
   * Check if a node is reachable from any allocated node or class starting position.
   * Uses BFS through the adjacency list. A node is reachable if:
   * - It is adjacent to an allocated node, OR
   * - It is adjacent to a class starting position (for first allocation), OR
   * - There is a path of unallocated nodes from an allocated node to this node
   *   where all intermediate nodes are small nodes (notables/keystones block paths)
   */
  isNodeReachable(nodeId) {
    if (this.allocatedNodes.has(nodeId)) return false;

    const node = this._nodeMap.get(nodeId);
    if (!node) return false;

    const neighbors = this._adjacencyList.get(nodeId) || [];
    const allAllocatedOrStart = new Set(this.allocatedNodes);

    for (const classPos of Object.values(this._classStartPositions)) {
      allAllocatedOrStart.add(classPos);
    }

    for (const neighborId of neighbors) {
      if (allAllocatedOrStart.has(neighborId)) return true;
    }

    return this._bfsReachable(nodeId, allAllocatedOrStart);
  }

  /**
   * BFS to check if there's a path from any allocated node to the target.
   * Only traverses through small nodes (notables/keystones must be allocated first).
   */
  _bfsReachable(targetId, allocatedSet) {
    const visited = new Set();
    const queue = [];

    for (const allocId of allocatedSet) {
      queue.push(allocId);
      visited.add(allocId);
    }

    while (queue.length > 0) {
      const current = queue.shift();
      const neighbors = this._adjacencyList.get(current) || [];

      for (const neighborId of neighbors) {
        if (neighborId === targetId) return true;
        if (visited.has(neighborId)) continue;

        const neighborNode = this._nodeMap.get(neighborId);
        if (!neighborNode) continue;

        if (neighborNode.type === 'notable' || neighborNode.type === 'keystone') {
          continue;
        }

        visited.add(neighborId);
        queue.push(neighborId);
      }
    }

    return false;
  }

  /**
   * Find the shortest path from any allocated node to the given node.
   * Used to highlight the allocation path when hovering an unallocated node.
   */
  _findPathToNode(targetId) {
    const visited = new Set();
    const parent = new Map();
    const queue = [];

    for (const allocId of this.allocatedNodes) {
      queue.push(allocId);
      visited.add(allocId);
    }

    for (const classPos of Object.values(this._classStartPositions)) {
      if (!visited.has(classPos)) {
        queue.push(classPos);
        visited.add(classPos);
      }
    }

    while (queue.length > 0) {
      const current = queue.shift();

      if (current === targetId) {
        const path = [];
        let node = targetId;
        while (node !== undefined) {
          path.unshift(node);
          node = parent.get(node);
        }
        return path;
      }

      const neighbors = this._adjacencyList.get(current) || [];
      for (const neighborId of neighbors) {
        if (visited.has(neighborId)) continue;
        visited.add(neighborId);
        parent.set(neighborId, current);
        queue.push(neighborId);
      }
    }

    return [];
  }

  // ============================================================
  // Zoom / Pan / View
  // ============================================================

  /**
   * Zoom in/out by a delta amount.
   */
  _zoomBy(delta) {
    const cx = this._displayWidth / 2;
    const cy = this._displayHeight / 2;
    this._zoomAt(delta, cx + this.canvas.getBoundingClientRect().left, cy + this.canvas.getBoundingClientRect().top);
  }

  /**
   * Zoom at a specific screen point (for mouse wheel zoom).
   * Adjusts camera position so the point under the cursor stays fixed.
   */
  _zoomAt(delta, screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = screenX - rect.left;
    const my = screenY - rect.top;

    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(0.3, Math.min(3.0, oldZoom + delta));

    if (newZoom === oldZoom) return;

    const scale = newZoom / oldZoom;
    this.camera.x = mx - (mx - this.camera.x) * scale;
    this.camera.y = my - (my - this.camera.y) * scale;
    this.camera.zoom = newZoom;
  }

  /**
   * Pan and zoom the camera to center on a specific node.
   */
  zoomToNode(nodeId) {
    const node = this._nodeMap.get(nodeId);
    if (!node) return;

    this.camera.zoom = 1.5;
    this.camera.x = this._displayWidth / 2 - node.x * this.camera.zoom;
    this.camera.y = this._displayHeight / 2 - node.y * this.camera.zoom;
    this.render();
  }

  /**
   * Reset the camera to show the class starting position or the tree center.
   */
  resetView() {
    let targetX = 0, targetY = 0;

    if (this.selectedClass && this._classStartPositions[this.selectedClass]) {
      const pos = this._classStartPositions[this.selectedClass];
      targetX = pos.x ?? 0;
      targetY = pos.y ?? 0;
    } else if (this.nodes.length > 0) {
      targetX = (this._treeBounds.minX + this._treeBounds.maxX) / 2;
      targetY = (this._treeBounds.minY + this._treeBounds.maxY) / 2;
    }

    this.camera.zoom = 0.8;
    this.camera.x = this._displayWidth / 2 - targetX * this.camera.zoom;
    this.camera.y = this._displayHeight / 2 - targetY * this.camera.zoom;
    this.render();
  }

  // ============================================================
  // Rendering
  // ============================================================

  /**
   * Main render function. Clears canvas, applies camera transform,
   * draws connections, nodes, highlights, minimap, and UI overlays.
   */
  render() {
    if (!this.ctx || !this._displayWidth) return;

    const ctx = this.ctx;
    const w = this._displayWidth;
    const h = this._displayHeight;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.camera.x, this.camera.y);
    ctx.scale(this.camera.zoom, this.camera.zoom);

    this._drawGrid();
    this._drawConnections();
    this._drawPathHighlight();
    this._drawSearchHighlights();
    this._drawNodes();
    this._drawClassStartPositions();
    this._drawRespecPreview();

    ctx.restore();

    this._drawMinimap();
    this._drawStatSummary();
    this._drawJewelSynergies();
  }

  /**
   * Draw a subtle background grid for spatial reference.
   */
  _drawGrid() {
    const ctx = this.ctx;
    const gridSize = 100;
    const startX = Math.floor(-this.camera.x / this.camera.zoom / gridSize) * gridSize;
    const startY = Math.floor(-this.camera.y / this.camera.zoom / gridSize) * gridSize;
    const endX = startX + this._displayWidth / this.camera.zoom + gridSize * 2;
    const endY = startY + this._displayHeight / this.camera.zoom + gridSize * 2;

    ctx.strokeStyle = 'rgba(74, 14, 78, 0.15)';
    ctx.lineWidth = 1 / this.camera.zoom;

    ctx.beginPath();
    for (let x = startX; x <= endX; x += gridSize) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gridSize) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  }

  /**
   * Draw all connections (lines) between nodes.
   * Allocated connections are drawn in gold, others in dim purple.
   */
  _drawConnections() {
    const ctx = this.ctx;

    for (const conn of this.connections) {
      const [aId, bId] = Array.isArray(conn) ? conn : [conn.from, conn.to];
      const nodeA = this._nodeMap.get(aId);
      const nodeB = this._nodeMap.get(bId);
      if (!nodeA || !nodeB) continue;

      const bothAllocated = this.allocatedNodes.has(aId) && this.allocatedNodes.has(bId);

      ctx.beginPath();
      ctx.moveTo(nodeA.x, nodeA.y);
      ctx.lineTo(nodeB.x, nodeB.y);

      if (bothAllocated) {
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = 'rgba(74, 14, 78, 0.4)';
        ctx.lineWidth = 1.5;
      }
      ctx.stroke();
    }
  }

  /**
   * Draw the highlighted path from allocated nodes to the hovered node.
   */
  _drawPathHighlight() {
    if (this.pathToNode.length < 2) return;

    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);

    ctx.beginPath();
    for (let i = 0; i < this.pathToNode.length; i++) {
      const node = this._nodeMap.get(this.pathToNode[i]);
      if (!node) continue;
      if (i === 0) {
        ctx.moveTo(node.x, node.y);
      } else {
        ctx.lineTo(node.x, node.y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /**
   * Draw highlights around search result nodes.
   */
  _drawSearchHighlights() {
    if (this.searchResults.length === 0) return;

    const ctx = this.ctx;
    const pulse = (Math.sin(Date.now() / 300) + 1) / 2;

    for (const nodeId of this.searchResults) {
      const node = this._nodeMap.get(nodeId);
      if (!node) continue;

      ctx.beginPath();
      ctx.arc(node.x, node.y, this._getNodeRadius(node) + 6 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 255, 200, ${0.4 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  /**
   * Draw all nodes with appropriate shapes and colors based on type and state.
   */
  _drawNodes() {
    const ctx = this.ctx;

    for (const node of this.nodes) {
      const isAllocated = this.allocatedNodes.has(node.id);
      const isHovered = this.hoveredNode?.id === node.id;
      const isSearchResult = this.searchResults.includes(node.id);
      const isReachable = !isAllocated && this.isNodeReachable(node.id);

      this._drawNodeShape(node, isAllocated, isHovered, isSearchResult, isReachable);
      this._drawNodeIcon(node, isAllocated);
    }
  }

  /**
   * Draw the shape of a single node based on its type.
   * - Normal: small circle
   * - Notable: medium circle
   * - Keystone: large hexagon
   * - Jewel socket: diamond
   */
  _drawNodeShape(node, isAllocated, isHovered, isSearchResult, isReachable) {
    const ctx = this.ctx;
    const radius = this._getNodeRadius(node);

    ctx.beginPath();

    switch (node.type) {
      case 'keystone':
        this._drawHexagon(ctx, node.x, node.y, radius);
        break;
      case 'jewel_socket':
        this._drawDiamond(ctx, node.x, node.y, radius);
        break;
      default:
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    }

    let fillColor, strokeColor, strokeW;

    if (isAllocated) {
      fillColor = node.type === 'keystone' ? '#ff8c00' : '#ffd700';
      strokeColor = '#fff8dc';
      strokeW = 3;
    } else if (isHovered) {
      fillColor = '#6b1f6f';
      strokeColor = '#c77dff';
      strokeW = 3;
    } else if (isReachable) {
      fillColor = 'rgba(100, 200, 150, 0.3)';
      strokeColor = 'rgba(100, 200, 150, 0.6)';
      strokeW = 2;
    } else if (isSearchResult) {
      fillColor = 'rgba(0, 255, 200, 0.2)';
      strokeColor = 'rgba(0, 255, 200, 0.5)';
      strokeW = 2;
    } else {
      fillColor = node.type === 'keystone' ? '#3a1050' : '#2a1540';
      strokeColor = '#4a0e4e';
      strokeW = 1.5;
    }

    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeW;
    ctx.stroke();

    if (node.type === 'jewel_socket') {
      this._drawJewelSocketInner(node);
    }
  }

  /**
   * Draw a hexagon shape for keystone nodes.
   */
  _drawHexagon(ctx, cx, cy, radius) {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 6;
      const x = cx + radius * Math.cos(angle);
      const y = cy + radius * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /**
   * Draw a diamond shape for jewel socket nodes.
   */
  _drawDiamond(ctx, cx, cy, radius) {
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx + radius, cy);
    ctx.lineTo(cx, cy + radius);
    ctx.lineTo(cx - radius, cy);
    ctx.closePath();
  }

  /**
   * Draw the inner indicator for jewel sockets (empty = hollow, filled = jewel color).
   */
  _drawJewelSocketInner(node) {
    const ctx = this.ctx;
    const jewel = this.insertedJewels[node.id];

    if (jewel) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = jewel.color || '#a335ee';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(node.x, node.y, 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(163, 53, 238, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  /**
   * Draw a small icon or letter inside a node to indicate its primary stat.
   */
  _drawNodeIcon(node, isAllocated) {
    const ctx = this.ctx;
    const icon = node.icon || this._getStatIcon(node);
    if (!icon) return;

    ctx.fillStyle = isAllocated ? '#1a0a2e' : '#c0b0d0';
    ctx.font = `${Math.max(8, this._getNodeRadius(node) * 0.7)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, node.x, node.y);
  }

  /**
   * Derive a single-character icon from a node's stats.
   */
  _getStatIcon(node) {
    if (!node.stats) return '';
    const keys = Object.keys(node.stats);
    if (keys.includes('strength')) return 'S';
    if (keys.includes('dexterity')) return 'D';
    if (keys.includes('intelligence')) return 'I';
    if (keys.includes('life')) return 'H';
    if (keys.includes('mana')) return 'M';
    if (keys.includes('damage')) return 'D';
    return '';
  }

  /**
   * Draw class starting position markers.
   */
  _drawClassStartPositions() {
    const ctx = this.ctx;

    for (const [className, pos] of Object.entries(this._classStartPositions)) {
      const pulse = (Math.sin(Date.now() / 500) + 1) / 2;

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 30 + pulse * 5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 215, 0, ${0.2 + pulse * 0.15})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
      ctx.fill();
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(className, pos.x, pos.y + 16);
    }
  }

  /**
   * Draw respec preview: nodes marked for removal are shown with red overlay.
   */
  _drawRespecPreview() {
    if (!this.respecMode || this.previewAllocations.size === 0) return;

    const ctx = this.ctx;

    for (const nodeId of this.previewAllocations) {
      const node = this._nodeMap.get(nodeId);
      if (!node) continue;

      ctx.beginPath();
      ctx.arc(node.x, node.y, this._getNodeRadius(node) + 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 60, 60, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 60, 60, 0.2)';
      ctx.fill();
    }
  }

  // ============================================================
  // Minimap
  // ============================================================

  /**
   * Draw the minimap in the corner showing the full tree bounds
   * and a rectangle indicating the current viewport.
   */
  _drawMinimap() {
    if (!this.minimapCtx || !this.minimapCanvas) return;

    const ctx = this.minimapCtx;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;

    ctx.clearRect(0, 0, mw, mh);
    ctx.fillStyle = 'rgba(10, 5, 20, 0.85)';
    ctx.fillRect(0, 0, mw, mh);

    const bounds = this._treeBounds;
    const treeW = bounds.maxX - bounds.minX;
    const treeH = bounds.maxY - bounds.minY;
    if (treeW === 0 || treeH === 0) return;

    const padding = 4;
    const scaleX = (mw - padding * 2) / treeW;
    const scaleY = (mh - padding * 2) / treeH;
    const scale = Math.min(scaleX, scaleY);

    const offsetX = padding + (mw - padding * 2 - treeW * scale) / 2;
    const offsetY = padding + (mh - padding * 2 - treeH * scale) / 2;

    const toMini = (wx, wy) => ({
      x: (wx - bounds.minX) * scale + offsetX,
      y: (wy - bounds.minY) * scale + offsetY
    });

    ctx.strokeStyle = 'rgba(74, 14, 78, 0.4)';
    ctx.lineWidth = 0.5;
    for (const conn of this.connections) {
      const [aId, bId] = Array.isArray(conn) ? conn : [conn.from, conn.to];
      const a = this._nodeMap.get(aId);
      const b = this._nodeMap.get(bId);
      if (!a || !b) continue;
      const pa = toMini(a.x, a.y);
      const pb = toMini(b.x, b.y);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    for (const node of this.nodes) {
      const p = toMini(node.x, node.y);
      const r = Math.max(1, this._getNodeRadius(node) * scale);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = this.allocatedNodes.has(node.id) ? '#ffd700' :
        node.type === 'keystone' ? '#ff8c00' :
        node.type === 'jewel_socket' ? '#a335ee' : '#4a0e4e';
      ctx.fill();
    }

    const vpLeft = -this.camera.x / this.camera.zoom;
    const vpTop = -this.camera.y / this.camera.zoom;
    const vpRight = (this._displayWidth - this.camera.x) / this.camera.zoom;
    const vpBottom = (this._displayHeight - this.camera.y) / this.camera.zoom;

    const tl = toMini(vpLeft, vpTop);
    const br = toMini(vpRight, vpBottom);

    ctx.strokeStyle = 'rgba(100, 200, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    ctx.fillStyle = 'rgba(100, 200, 255, 0.05)';
    ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, mw, mh);
  }

  // ============================================================
  // Stat Summary Panel
  // ============================================================

  /**
   * Update and display the total stats from all allocated nodes.
   * Shown in a side panel or overlay.
   */
  _updateStatSummary() {
    this.totalStats = this._computeTotalStats();
    this._renderStatSummary();
  }

  /**
   * Sum all stats from allocated nodes. Returns a flat object.
   */
  _computeTotalStats() {
    const stats = {};

    for (const nodeId of this.allocatedNodes) {
      const node = this._nodeMap.get(nodeId);
      if (!node || !node.stats) continue;

      for (const [key, value] of Object.entries(node.stats)) {
        stats[key] = (stats[key] || 0) + value;
      }
    }

    for (const jewel of Object.values(this.insertedJewels)) {
      if (jewel.stats) {
        for (const [key, value] of Object.entries(jewel.stats)) {
          stats[key] = (stats[key] || 0) + value;
        }
      }
    }

    for (const synergy of this.jewelSynergies) {
      if (synergy.bonus) {
        for (const [key, value] of Object.entries(synergy.bonus)) {
          stats[key] = (stats[key] || 0) + value;
        }
      }
    }

    return stats;
  }

  /**
   * Render the stat summary in the DOM.
   */
  _renderStatSummary() {
    const container = document.getElementById('skill-tree-stats');
    if (!container) return;

    const statLabels = {
      strength: 'Strength', dexterity: 'Dexterity', intelligence: 'Intelligence',
      life: 'Maximum Life', mana: 'Maximum Mana', energyShield: 'Energy Shield',
      damage: 'Increased Damage', attackSpeed: 'Attack Speed', castSpeed: 'Cast Speed',
      critChance: 'Critical Strike Chance', critMultiplier: 'Critical Strike Multiplier',
      armor: 'Armour', evasion: 'Evasion Rating', blockChance: 'Block Chance',
      fireResist: 'Fire Resistance', coldResist: 'Cold Resistance',
      lightningResist: 'Lightning Resistance', chaosResist: 'Chaos Resistance',
      allStats: 'All Attributes', allResist: 'All Resistances',
      lifeRegen: 'Life Regeneration', manaRegen: 'Mana Regeneration',
      movementSpeed: 'Movement Speed', areaDamage: 'Area Damage',
      minionDamage: 'Minion Damage', minionLife: 'Minion Life',
      fireDamage: 'Fire Damage', coldDamage: 'Cold Damage',
      lightningDamage: 'Lightning Damage', chaosDamage: 'Chaos Damage',
      physicalDamage: 'Physical Damage'
    };

    const priority = [
      'strength', 'dexterity', 'intelligence', 'life', 'mana', 'energyShield',
      'allStats', 'damage', 'attackSpeed', 'castSpeed', 'critChance', 'critMultiplier',
      'armor', 'evasion', 'blockChance', 'allResist',
      'fireResist', 'coldResist', 'lightningResist', 'chaosResist',
      'lifeRegen', 'manaRegen', 'movementSpeed'
    ];

    let html = '<div class="stat-summary-title">Total Stats</div>';
    let hasStats = false;

    for (const key of priority) {
      if (this.totalStats[key]) {
        hasStats = true;
        const label = statLabels[key] || key;
        const value = this.totalStats[key];
        const displayValue = value % 1 === 0 ? value : value.toFixed(1);
        const suffix = key.includes('Speed') || key.includes('Chance') || key.includes('Resist') || key.includes('Regen') ? '%' : '';
        const prefix = key.includes('damage') || key.includes('Damage') || key.includes('Speed') ? '+' : '';
        html += `<div class="stat-row"><span class="stat-label">${label}</span><span class="stat-value">${prefix}${displayValue}${suffix}</span></div>`;
      }
    }

    for (const [key, value] of Object.entries(this.totalStats)) {
      if (!priority.includes(key) && value) {
        hasStats = true;
        html += `<div class="stat-row"><span class="stat-label">${key}</span><span class="stat-value">${value}</span></div>`;
      }
    }

    if (!hasStats) {
      html += '<div class="stat-empty">No nodes allocated</div>';
    }

    container.innerHTML = html;
  }

  // ============================================================
  // Jewel Socket Management
  // ============================================================

  /**
   * Show a dialog to insert a jewel into a socket.
   * Lists available jewels from the player's inventory.
   */
  _showJewelInsertionDialog(socketId, socketNode) {
    const dialog = document.getElementById('jewel-insertion-dialog');
    if (!dialog) {
      this._createJewelInsertionDialog(socketId, socketNode);
      return;
    }

    this._populateJewelInsertionDialog(socketId, socketNode);
    dialog.classList.remove('hidden');
  }

  /**
   * Dynamically create the jewel insertion dialog if it doesn't exist.
   */
  _createJewelInsertionDialog(socketId, socketNode) {
    const dialog = document.createElement('div');
    dialog.id = 'jewel-insertion-dialog';
    dialog.className = 'modal-overlay hidden';
    dialog.innerHTML = `
      <div class="modal-dialog jewel-dialog">
        <div class="modal-header">
          <h3>Insert Jewel</h3>
          <button class="modal-close" onclick="document.getElementById('jewel-insertion-dialog')?.classList.add('hidden')">&times;</button>
        </div>
        <div class="modal-body" id="jewel-insertion-list"></div>
        <div class="modal-footer">
          <button class="btn btn-sm btn-grey" onclick="document.getElementById('jewel-insertion-dialog')?.classList.add('hidden')">Cancel</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);
    this._populateJewelInsertionDialog(socketId, socketNode);
    dialog.classList.remove('hidden');
  }

  /**
   * Populate the jewel insertion dialog with available jewels from inventory.
   */
  _populateJewelInsertionDialog(socketId, socketNode) {
    const list = document.getElementById('jewel-insertion-list');
    if (!list) return;

    const jewels = this._getAvailableJewels();

    if (jewels.length === 0) {
      list.innerHTML = '<div class="empty-state">No jewels in inventory.</div>';
      return;
    }

    const socketType = socketNode.socketType || 'any';
    const compatible = jewels.filter(j =>
      j.type === 'jewel' && (j.socketType === socketType || socketType === 'any' || !j.socketType)
    );

    if (compatible.length === 0) {
      list.innerHTML = `<div class="empty-state">No compatible jewels for socket type "${socketType}".</div>`;
      return;
    }

    list.innerHTML = compatible.map(jewel => `
      <div class="jewel-option" data-jewel-id="${jewel.id}" data-jewel-slot="${socketId}">
        <div class="jewel-name" style="color: ${this._getRarityColor(jewel.rarity)}">${jewel.name}</div>
        <div class="jewel-stats">${this._formatJewelStats(jewel)}</div>
        <div class="jewel-type">${jewel.jewelType || 'Generic Jewel'}</div>
      </div>
    `).join('');

    list.querySelectorAll('.jewel-option').forEach(el => {
      el.addEventListener('click', () => {
        const jewelId = el.dataset.jewelId;
        const sId = el.dataset.jewelSlot;
        const jewel = jewels.find(j => j.id === jewelId);
        if (jewel) {
          this.insertJewel(sId, jewel);
          document.getElementById('jewel-insertion-dialog')?.classList.add('hidden');
        }
      });
    });
  }

  /**
   * Get available jewels from the player's inventory.
   */
  _getAvailableJewels() {
    const inventory = window.GameState?.player?.inventory || [];
    return inventory.filter(item => (item.item_type === 'jewel' || item.type === 'jewel') && !item.isEquipped && item.slot_type !== 'jewel_socket');
  }

  /**
   * Show a dialog to remove an existing jewel from a socket.
   */
  _showJewelRemovalDialog(socketId, jewel) {
    const dialog = document.getElementById('jewel-removal-dialog');
    if (!dialog) {
      this._createJewelRemovalDialog(socketId, jewel);
      return;
    }

    const body = document.getElementById('jewel-removal-body');
    if (body) {
      body.innerHTML = `
        <p>Remove <strong style="color: ${this._getRarityColor(jewel.rarity)}">${jewel.name}</strong> from socket?</p>
        <div class="jewel-stats">${this._formatJewelStats(jewel)}</div>
      `;
    }

    const confirmBtn = document.getElementById('jewel-removal-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        this.removeJewel(socketId);
        dialog.classList.add('hidden');
      };
    }

    dialog.classList.remove('hidden');
  }

  /**
   * Dynamically create the jewel removal dialog.
   */
  _createJewelRemovalDialog(socketId, jewel) {
    const dialog = document.createElement('div');
    dialog.id = 'jewel-removal-dialog';
    dialog.className = 'modal-overlay hidden';
    dialog.innerHTML = `
      <div class="modal-dialog jewel-dialog">
        <div class="modal-header">
          <h3>Remove Jewel</h3>
          <button class="modal-close" onclick="document.getElementById('jewel-removal-dialog')?.classList.add('hidden')">&times;</button>
        </div>
        <div class="modal-body" id="jewel-removal-body">
          <p>Remove <strong style="color: ${this._getRarityColor(jewel.rarity)}">${jewel.name}</strong> from socket?</p>
          <div class="jewel-stats">${this._formatJewelStats(jewel)}</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-sm btn-grey" onclick="document.getElementById('jewel-removal-dialog')?.classList.add('hidden')">Cancel</button>
          <button class="btn btn-sm btn-red" id="jewel-removal-confirm">Remove</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    const confirmBtn = document.getElementById('jewel-removal-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        this.removeJewel(socketId);
        dialog.classList.add('hidden');
      };
    }

    dialog.classList.remove('hidden');
  }

  /**
   * Insert a jewel into a socket. Applies stats and sends to server.
   */
  async insertJewel(socketId, jewel) {
    if (this.insertedJewels[socketId]) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Socket already has a jewel.', 'warning');
      }
      return;
    }

    this.insertedJewels[socketId] = {
      id: jewel.id,
      name: jewel.name,
      type: jewel.jewelType || 'generic',
      rarity: jewel.rarity,
      color: this._getJewelColor(jewel.jewelType),
      stats: jewel.stats || {},
      synergyBonus: jewel.synergyBonus || null,
      complementaryBonus: jewel.complementaryBonus || null,
      socketType: jewel.socketType || null
    };

    this._computeJewelSynergies();
    this._updateStatSummary();

    if (window.GameAPI) {
      try {
        await window.GameAPI.insertJewel({ characterId: window.GameAPI.characterId, socket_node_id: socketId, jewel_id: jewel.id });
      } catch (err) {
        console.error('[SkillTreeUI] Failed to insert jewel:', err);
        delete this.insertedJewels[socketId];
        this._computeJewelSynergies();
        this._updateStatSummary();
        if (window.NotificationManager) {
          window.NotificationManager.show('Failed to insert jewel.', 'error');
        }
        return;
      }
    }

    if (window.NotificationManager) {
      window.NotificationManager.show(`Inserted: ${jewel.name}`, 'success');
    }

    this.render();
  }

  /**
   * Remove a jewel from a socket. Returns it to inventory.
   */
  async removeJewel(socketId) {
    const jewel = this.insertedJewels[socketId];
    if (!jewel) return;

    delete this.insertedJewels[socketId];

    this._computeJewelSynergies();
    this._updateStatSummary();

    if (window.GameAPI) {
      try {
        await window.GameAPI.removeJewel({ characterId: window.GameAPI.characterId, socket_node_id: socketId });
      } catch (err) {
        console.error('[SkillTreeUI] Failed to remove jewel:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show('Failed to remove jewel.', 'error');
        }
        return;
      }
    }

    if (window.NotificationManager) {
      window.NotificationManager.show(`Removed: ${jewel.name}`, 'info');
    }

    this.render();
  }

  /**
   * Get a color for a jewel type for visual display.
   */
  _getJewelColor(type) {
    const colors = {
      fire: '#ff4500', cold: '#00bfff', lightning: '#ffd700',
      chaos: '#9400d3', physical: '#c0c0c0', life: '#ff0000',
      mana: '#0000ff', strength: '#ff6347', dexterity: '#32cd32',
      intelligence: '#4169e1', generic: '#a335ee'
    };
    return colors[type] || colors.generic;
  }

  /**
   * Show the jewel overview panel listing all inserted jewels and synergies.
   */
  _showJewelOverview() {
    const panel = document.getElementById('jewel-overview-panel');
    if (!panel) return;

    const socketCount = Object.keys(this.insertedJewels).length;
    if (socketCount === 0) {
      panel.innerHTML = '<div class="empty-state">No jewels inserted.</div>';
      return;
    }

    let html = '<div class="jewel-overview-title">Inserted Jewels</div>';

    for (const [socketId, jewel] of Object.entries(this.insertedJewels)) {
      html += `
        <div class="jewel-entry">
          <div class="jewel-name" style="color: ${this._getRarityColor(jewel.rarity)}">${jewel.name}</div>
          <div class="jewel-stats">${this._formatJewelStats(jewel)}</div>
          <div class="jewel-socket-id">Socket: ${socketId}</div>
        </div>
      `;
    }

    if (this.jewelSynergies.length > 0) {
      html += '<div class="synergy-title">Active Synergies</div>';
      for (const synergy of this.jewelSynergies) {
        html += `
          <div class="synergy-entry ${synergy.type}">
            <div class="synergy-type">${synergy.type === 'matching' ? 'Matching' : 'Complementary'}: ${synergy.jewelType}</div>
            <div class="synergy-bonus">${this._formatBonusStats(synergy.bonus)}</div>
          </div>
        `;
      }
    }

    panel.innerHTML = html;
    panel.classList.remove('hidden');
  }

  /**
   * Render jewel synergy display in the main panel.
   */
  _drawJewelSynergies() {
    const container = document.getElementById('jewel-synergies-display');
    if (!container) return;

    if (this.jewelSynergies.length === 0) {
      container.innerHTML = '';
      return;
    }

    let html = '<div class="synergies-header">Active Jewel Synergies</div>';
    for (const synergy of this.jewelSynergies) {
      const icon = synergy.type === 'matching' ? '🔗' : '⚡';
      html += `
        <div class="synergy-badge ${synergy.type}">
          ${icon} ${synergy.jewelType}: ${this._formatBonusStats(synergy.bonus)}
        </div>
      `;
    }
    container.innerHTML = html;
  }

  // ============================================================
  // Respec
  // ============================================================

  /**
   * Toggle respec preview mode. Shows which nodes would be refunded.
   */
  _toggleRespecMode() {
    this.respecMode = !this.respecMode;

    if (this.respecMode) {
      this.previewAllocations = new Set(this.allocatedNodes);
      if (window.NotificationManager) {
        window.NotificationManager.show('Respec mode: Click allocated nodes to keep them. Click Confirm to refund unselected nodes.', 'info');
      }
    } else {
      this.previewAllocations.clear();
      if (window.NotificationManager) {
        window.NotificationManager.show('Respec mode disabled.', 'info');
      }
    }

    this._updateRespecPreview();
    this.render();
  }

  /**
   * Update the respec preview UI showing stats that would be lost/gained.
   */
  _updateRespecPreview() {
    const container = document.getElementById('respec-preview');
    if (!container) return;

    if (!this.respecMode) {
      container.innerHTML = '';
      return;
    }

    const keptNodes = new Set();
    for (const nodeId of this.allocatedNodes) {
      if (!this.previewAllocations.has(nodeId)) {
        keptNodes.add(nodeId);
      }
    }

    const refundCount = this.previewAllocations.size;
    const refundSP = refundCount;

    let html = `<div class="respec-preview-title">Respec Preview</div>`;
    html += `<div class="respec-info">Refunding ${refundCount} nodes for ${refundSP} skill points</div>`;

    const lostStats = {};
    for (const nodeId of this.previewAllocations) {
      const node = this._nodeMap.get(nodeId);
      if (!node || !node.stats) continue;
      for (const [key, value] of Object.entries(node.stats)) {
        lostStats[key] = (lostStats[key] || 0) + value;
      }
    }

    if (Object.keys(lostStats).length > 0) {
      html += '<div class="respec-stats-lost">Stats to lose:</div>';
      for (const [key, value] of Object.entries(lostStats)) {
        html += `<div class="respec-stat-loss">-${key}: ${value}</div>`;
      }
    }

    html += `
      <div class="respec-actions">
        <button class="btn btn-sm btn-gold" id="respec-confirm-btn">Confirm Respec</button>
        <button class="btn btn-sm btn-grey" id="respec-cancel-btn">Cancel</button>
      </div>
    `;

    container.innerHTML = html;

    const confirmBtn = document.getElementById('respec-confirm-btn');
    const cancelBtn = document.getElementById('respec-cancel-btn');

    if (confirmBtn) confirmBtn.addEventListener('click', () => this.applyRespec());
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
      this.respecMode = false;
      this.previewAllocations.clear();
      container.innerHTML = '';
      this.render();
    });
  }

  /**
   * Apply the respec: refund unselected nodes, keep selected ones.
   * Sends to server and updates local state.
   */
  async applyRespec() {
    const nodesToRefund = Array.from(this.previewAllocations);

    if (nodesToRefund.length === 0) {
      if (window.NotificationManager) {
        window.NotificationManager.show('No nodes selected for refund.', 'warning');
      }
      return;
    }

    if (window.GameAPI) {
      try {
        const result = await window.GameAPI.respecSkills({ characterId: window.GameAPI.characterId });
        this.allocatedNodes = new Set(result.allocatedNodes || []);
        this.insertedJewels = result.insertedJewels || {};
        this.pendingAllocations = [];
        this._undoStack = [];
      } catch (err) {
        console.error('[SkillTreeUI] Respec failed:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Respec failed: ${err.message}`, 'error');
        }
        return;
      }
    } else {
      for (const nodeId of nodesToRefund) {
        this.allocatedNodes.delete(nodeId);
      }
      this.pendingAllocations = [];
      this._undoStack = [];
    }

    this.respecMode = false;
    this.previewAllocations.clear();
    this._buildNodeMap();
    this._computeJewelSynergies();
    this._updateStatSummary();
    this._updateSkillPointDisplay();

    const refundEl = document.getElementById('respec-preview');
    if (refundEl) refundEl.innerHTML = '';

    if (window.NotificationManager) {
      window.NotificationManager.show(`Refunded ${nodesToRefund.length} nodes.`, 'success');
    }

    this.render();
  }

  // ============================================================
  // Undo
  // ============================================================

  /**
   * Undo the last skill point allocation (before server confirmation).
   * Only works for the most recent allocation.
   */
  _undoLastAllocation() {
    if (this._undoStack.length === 0) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Nothing to undo.', 'info');
      }
      return;
    }

    const lastAction = this._undoStack.pop();

    if (lastAction.action === 'allocate') {
      this.allocatedNodes.delete(lastAction.nodeId);
      const idx = this.pendingAllocations.indexOf(lastAction.nodeId);
      if (idx !== -1) this.pendingAllocations.splice(idx, 1);

      const node = this._nodeMap.get(lastAction.nodeId);
      if (node) {
        this._removeNodeStats(node);
      }

      this._updateStatSummary();
      this._updateSkillPointDisplay();

      if (window.NotificationManager) {
        window.NotificationManager.show('Undid last allocation.', 'info');
      }

      this.render();
    }
  }

  // ============================================================
  // Search
  // ============================================================

  /**
   * Search nodes by stat text, node name, or type.
   * Highlights matching nodes on the tree.
   */
  _searchNodes(term) {
    this.searchResults = [];
    if (!term) return;

    for (const node of this.nodes) {
      const nameMatch = node.name && node.name.toLowerCase().includes(term);
      const statMatch = node.stats && Object.keys(node.stats).some(s => s.toLowerCase().includes(term));
      const typeMatch = node.type && node.type.toLowerCase().includes(term);

      if (nameMatch || statMatch || typeMatch) {
        this.searchResults.push(node.id);
      }
    }
  }

  // ============================================================
  // Tooltips
  // ============================================================

  /**
   * Show a tooltip for the hovered node with stats and allocation info.
   */
  _showNodeTooltip(node, x, y) {
    if (!window.TooltipManager) return;

    const isAllocated = this.allocatedNodes.has(node.id);
    const isReachable = !isAllocated && this.isNodeReachable(node.id);

    let lines = [];
    lines.push({ text: node.name || 'Passive Node', color: '#ffd700', bold: true });

    if (node.type === 'keystone') {
      lines.push({ text: 'Keystone', color: '#ff8c00', bold: true });
    } else if (node.type === 'notable') {
      lines.push({ text: 'Notable', color: '#c77dff', bold: true });
    } else if (node.type === 'jewel_socket') {
      lines.push({ text: 'Jewel Socket', color: '#a335ee', bold: true });
    }

    if (node.stats) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      for (const [key, value] of Object.entries(node.stats)) {
        const displayValue = value % 1 === 0 ? value : value.toFixed(1);
        const suffix = key.includes('Speed') || key.includes('Chance') || key.includes('Resist') ? '%' : '';
        const prefix = key.includes('damage') || key.includes('Damage') || key.includes('Speed') ? '+' : '';
        lines.push({ text: `${prefix}${displayValue}${suffix} ${this._formatStatName(key)}`, color: '#c0b0d0' });
      }
    }

    if (node.description) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: node.description, color: '#a090b0', italic: true });
    }

    if (isAllocated) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: 'Allocated', color: '#ffd700' });
    } else if (isReachable) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: 'Click to allocate', color: '#64c896' });
    }

    window.TooltipManager.show(lines, x, y);
  }

  _hideTooltip() {
    if (window.TooltipManager) {
      window.TooltipManager.hide();
    }
  }

  // ============================================================
  // Helpers
  // ============================================================

  /**
   * Apply a node's stats to the running total.
   */
  _applyNodeStats(node) {
    if (!node.stats) return;
    for (const [key, value] of Object.entries(node.stats)) {
      this.totalStats[key] = (this.totalStats[key] || 0) + value;
    }
  }

  /**
   * Remove a node's stats from the running total.
   */
  _removeNodeStats(node) {
    if (!node.stats) return;
    for (const [key, value] of Object.entries(node.stats)) {
      this.totalStats[key] = (this.totalStats[key] || 0) - value;
      if (this.totalStats[key] === 0) delete this.totalStats[key];
    }
  }

  /**
   * Get stats granted by a specific node.
   */
  getNodeStats(nodeId) {
    const node = this._nodeMap.get(nodeId);
    return node?.stats || {};
  }

  /**
   * Get the total stats from all allocated nodes.
   */
  getTotalStats() {
    return { ...this.totalStats };
  }

  /**
   * Format node stats as a short string for notifications.
   */
  _formatNodeStats(node) {
    if (!node.stats) return '';
    return Object.entries(node.stats)
      .map(([k, v]) => `+${v} ${this._formatStatName(k)}`)
      .join(', ');
  }

  /**
   * Format jewel stats for display.
   */
  _formatJewelStats(jewel) {
    if (!jewel.stats) return '';
    return Object.entries(jewel.stats)
      .map(([k, v]) => `+${v} ${this._formatStatName(k)}`)
      .join('<br>');
  }

  /**
   * Format bonus stats for synergy display.
   */
  _formatBonusStats(bonus) {
    if (!bonus) return '';
    return Object.entries(bonus)
      .map(([k, v]) => `+${v} ${this._formatStatName(k)}`)
      .join(', ');
  }

  /**
   * Convert a stat key to a human-readable name.
   */
  _formatStatName(key) {
    const names = {
      strength: 'Strength', dexterity: 'Dexterity', intelligence: 'Intelligence',
      life: 'Life', mana: 'Mana', energyShield: 'Energy Shield',
      damage: 'Damage', attackSpeed: 'Attack Speed', castSpeed: 'Cast Speed',
      critChance: 'Crit Chance', critMultiplier: 'Crit Multiplier',
      armor: 'Armour', evasion: 'Evasion', blockChance: 'Block Chance',
      fireResist: 'Fire Resist', coldResist: 'Cold Resist',
      lightningResist: 'Lightning Resist', chaosResist: 'Chaos Resist',
      allStats: 'All Stats', allResist: 'All Resistances',
      lifeRegen: 'Life Regen', manaRegen: 'Mana Regen',
      movementSpeed: 'Movement Speed', areaDamage: 'Area Damage',
      minionDamage: 'Minion Damage', minionLife: 'Minion Life',
      fireDamage: 'Fire Damage', coldDamage: 'Cold Damage',
      lightningDamage: 'Lightning Damage', chaosDamage: 'Chaos Damage',
      physicalDamage: 'Physical Damage'
    };
    return names[key] || key;
  }

  /**
   * Get color for item rarity.
   */
  _getRarityColor(rarity) {
    const colors = {
      normal: '#c0c0c0', magic: '#3498db', rare: '#ffd700',
      unique: '#ff8c00', legendary: '#e74c3c'
    };
    return colors[rarity] || '#c0c0c0';
  }

  /**
   * Update the skill point display in the UI.
   */
  _updateSkillPointDisplay() {
    const playerSP = window.GameState?.player?.skillPoints ?? 0;
    const usedSP = this.allocatedNodes.size;
    const availableSP = playerSP - usedSP;

    const el = document.getElementById('skill-points-display');
    if (el) {
      el.textContent = `Skill Points: ${availableSP} available (${usedSP} allocated)`;
    }

    const spEl = document.getElementById('skill-points');
    if (spEl) {
      spEl.textContent = availableSP;
    }
  }

  /**
   * Show an error message in the skill tree panel.
   */
  _showError(message) {
    const container = document.getElementById('skill-tree-error');
    if (container) {
      container.textContent = message;
      container.classList.remove('hidden');
    } else if (window.NotificationManager) {
      window.NotificationManager.show(message, 'error');
    }
  }

  /**
   * Destroy the skill tree UI, cancel render loop, unbind events.
   */
  destroy() {
    if (this._animFrame) {
      cancelAnimationFrame(this._animFrame);
      this._animFrame = null;
    }
    this._isInitialized = false;
    this.hoveredNode = null;
    this.pathToNode = [];
    this._hideTooltip();
  }
}

window.SkillTreeUI = new SkillTreeUI();
