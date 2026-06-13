# Aethermoor - Build Phases

This document outlines the 15-phase development plan for Aethermoor, a browser-based roguelike ARPG.

## Phase Overview

| Phase | Status | Description |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | Project scaffolding — 268 files: backend, frontend, website, admin, world data, docs |
| Phase 2 | ✅ Complete | Core engine — physics, camera, input, renderer, particles, combat UI, minion AI, loot system |
| Phase 3 | ✅ Complete | UI panels — inventory, character, skills, chat, quests, vendors, trade, guild, HUD, minimap, map, NPCs |
| Phase 4 | ✅ Complete | Skill/class data files — passive_tree.json, jewels.json, skill_gems_extended.json, class_definitions.json, keystone_nodes.json |
| Phase 5 | ✅ Complete | Backend integration — skill routes (10 endpoints), API fixes, blueprint registration |
| Phase 6 | ✅ Complete | Route fixes — quest routing, endpoint aliases, character model updates |
| Phase 7 | ✅ Complete | WebSocket support — Flask-SocketIO, WebSocket handlers, broadcast utilities |
| Phase 8 | ✅ Complete | Combat integration — WS damage broadcasts, combat round-trip, xp_gain, monster_death |
| Phase 9 | ✅ Complete | Character creation + class system — fixed class mismatch, normalized class names, backend translation layer |
| Phase 10 | ✅ Complete | Zone/world loading — procedural zones, NPC spawning, monster spawning, world state sync |
| Phase 11 | ✅ Complete | Loot & economy — item generation, loot drops, currency system, vendor integration |
| Phase 12 | ✅ Complete | Quest & story flow — quest acceptance/completion, act progression, cutscenes, codex |
| Phase 13 | ✅ Complete | Minion system — minion spawning, AI, Dominus Rise boss minion mechanic |
| Phase 14 | ✅ Complete | Endgame + Pet + Housing — endless rift, challenges, pet companions, player housing |
| Phase 15 | ✅ Complete | Polish, deployment & docs — deployment guide, doc updates, PHASES.md |

---

## Phase Details

### Phase 1: Project Scaffolding
- Backend: Flask application factory, database setup, config
- Frontend: HTML5 Canvas game shell, CSS framework
- Admin: Dashboard, user management, item management
- Website: Landing page, forum, account management
- World Data: Zone definitions, NPC definitions, monster templates, item templates
- Documentation: README, architecture, game design, database schema

### Phase 2: Core Engine
- Physics: Movement, collision detection
- Camera: Follow player, shake effects
- Input: Keyboard, mouse, gamepad support
- Renderer: Tile-based rendering, sprite batching
- Particles: Spell effects, damage numbers
- Combat UI: Health/mana bars, skill icons
- Minion AI: Behavior modes, targeting
- Loot System: Drop tables, item pickup

### Phase 3: UI Panels
- Inventory: Grid-based item display, drag/drop
- Character: Paper doll, stat display
- Skills: Skill bar, gem socket UI
- Chat: Multi-channel, tabs, emotes
- Quests: Journal, objective tracking
- Vendors: Buy/sell interface
- Trade: Secure trade window
- Guild: Roster, bank, perks
- HUD: Resource bars, buff icons
- Minimap: Zone map, fog of war
- Map: Full zone exploration
- NPCs: Dialogue trees, interaction

### Phase 4: Skill/Class Data Files
- `passive_tree.json`: 916KB, 1,362 nodes, 15,133 connections
- `jewels.json`: 37KB, 8 socket types, 50+ jewels
- `skill_gems_extended.json`: 1.07MB, 1,825 gems
- `class_definitions.json`: 152KB, 8 classes, 24 ascendancies
- `keystone_nodes.json`: 27KB, 120 keystones
- Frontend data loader: BFS reachability, path-finding, stat aggregation

### Phase 5: Backend Integration
- 10 skill tree endpoints: tree-data, get, allocate, respec, partial-respec, insert-jewel, remove-jewel, ascendancy/allocate, gem/socket, gem/unsocket
- Fixed world data paths
- Fixed API parameter mismatches
- Character model updates (ascendancy_points, classPrimary/classSecondary aliases)
- skills_bp blueprint registration

### Phase 6: Route Fixes
- Quest routing: /api/game/quests/* aliases
- Response flattening for frontend compatibility
- Abandon quest endpoint
- Codex, proficiencies, reputation, challenges, vendor buy/sell routes
- Inventory move endpoint

### Phase 7: WebSocket Support
- Flask-SocketIO integration with /ws/game namespace
- WebSocket handlers: auth, sync_request, use_skill, attack, position_update
- Broadcast utilities for damage, xp_gain, level_up, loot_drop, etc.
- Session tracking for authenticated connections

### Phase 8: Combat Integration
- REST combat endpoints broadcast via WebSocket
- damage event on hit
- monster_death event on kill
- xp_gain and level_up events on combat resolve
- Frontend xp_gain handler added

### Phase 9: Character Creation + Class System
- Fixed frontend class dropdown (5 → 8 classes)
- Backend class name normalization (warrior → marauder, mage → witch, rogue → shadow)
- All 8 classes: Marauder, Witch, Occultist, Healer, Fighter, Necromancer, Ranger, Shadow
- 24 ascendancy classes (3 per base class)

### Phase 10: Zone/World Loading
- Zone data loaded from world_data/zones/zone_definitions.json
- NPCs spawned per zone from zone-specific NPC files
- Monsters spawned per zone from theme-based monster files
- Zone change broadcasted via WebSocket
- sync_request returns zone, NPCs, and monsters

### Phase 11: Loot & Economy
- Item generation: rarity rolls, mod generation, sockets, links
- Currency system: Gold, Chaos Orb, Exalted Orb, Divine Orb, and 8 more currencies
- Drop table resolution on monster death
- Loot drop broadcast via WebSocket
- Vendor buy/sell pricing formulas

### Phase 12: Quest & Story Flow
- Quest listing, acceptance, progress, turn-in, abandon
- 27+ main story quests across 4 acts
- Story progress, cutscene triggers, codex entries
- Quest/cutscene updates broadcast via WebSocket

### Phase 13: Minion System
- 8 minion types: Skeleton, Zombie, Spectre, Golem, Demon, Construct, Spirit, Beast
- Minion summoning, dismissal, recovery
- AI decision system (aggressive, defensive, ranged, support, pack)
- **Dominus Rise**: Necromancer keystone — raise boss as minion (50% stats, 10min duration, 7-day cooldown)
- Legendary abilities at minion level 100

### Phase 14: Endgame + Pet + Housing
- **Endless Rift**: 100-floor procedural dungeon with scaling difficulty
- Daily/weekly challenges with rewards
- Pet system (non-combat companions, cosmetic + utility)
- Player housing with decorations and crafting stations
- Housing portal for fast travel home

### Phase 15: Polish, Deployment & Doc Update
- Updated architecture.md to Python Flask
- Updated deployment.md structure
- Updated directory structure in docs
- Created PHASES.md (this document)

---

## Classes

### 8 Base Classes

| Internal Key | Display Name | Primary Stat | Ascendancies |
|--------------|-------------|-------------|--------------|
| marauder | Marauder | Strength | Juggernaut, Berserker, Chieftain |
| witch | Witch | Intelligence | Inquisitor, Elementalist, Necromancer |
| occultist | Occultist | Intelligence | Void Walker, Curse Weaver, Soul Binder |
| healer | Healer | Strength/Intelligence | Templar, Crusader, Oracle |
| fighter | Fighter | Dexterity/Strength | Duelist, Gladiator, Slayer |
| necromancer | Necromancer | Intelligence | Death Knight, Bone Sage, Plague Bearer |
| ranger | Ranger | Dexterity | Deadeye, Pathfinder, Warden |
| shadow | Shadow | Dexterity/Intelligence | Assassin, Trickster, Saboteur |

### Ascendancy Classes

Each base class has 3 ascendancy specializations unlocked at level 50:
- Marauder → Juggernaut, Berserker, Chieftain
- Witch → Inquisitor, Elementalist, **Necromancer** (overlaps with base Necromancer)
- Occultist → Void Walker, Curse Weaver, Soul Binder
- Healer → Templar, Crusader, Oracle
- Fighter → Duelist, Gladiator, Slayer
- Necromancer → Death Knight, Bone Sage, Plague Bearer
- Ranger → Deadeye, Pathfinder, Warden
- Shadow → Assassin, Trickster, Saboteur

---

## Special Features

### Dominus Rise (Necromancer Keystone)
- Allows raising defeated bosses as minions
- Boss minion has 50% of boss stats
- Duration: 10 minutes
- Cooldown: 7 days
- Only one boss minion at a time

### No Hard Zone Gates
- Out-of-level-area monsters apply debuffs to players
- No hard blocking between zones
- XP penalty for fighting far below player level

### Hardcore Mode
- Permanent death on character death
- Character marked as deceased, cannot respawn
- Soft delete (marked dead) vs hard delete for normal characters

---

## Tech Stack

- **Backend**: Python Flask + SQLite (WAL mode)
- **Real-time**: Flask-SocketIO with gevent
- **Frontend**: HTML5 Canvas + Vanilla JavaScript
- **Admin**: Vanilla JavaScript
- **World Data**: JSON files (version controlled)
- **Deployment**: Shared hosting compatible (Python 3.8+)

---

## Key Files

### Backend
- `backend/app.py` — Main application factory (combined server)
- `backend/servers/game_server.py` — Game server with WebSocket support
- `backend/engine/` — Game logic (combat, items, economy, minions, etc.)
- `backend/routes/` — API endpoints (26 blueprint modules)
- `backend/models/` — SQLAlchemy models (18 files)

### Frontend
- `frontend/index.html` — Main game page
- `frontend/js/main.js` — Entry point, UI initialization
- `frontend/js/game/` — Game systems (player, monsters, combat, skills, etc.)
- `frontend/js/data/` — Static data loaders

### World Data
- `world_data/zones/` — Zone definitions (12 zones)
- `world_data/monsters/` — Monster templates by theme
- `world_data/npcs/` — NPC definitions per zone
- `world_data/quests/` — Quest definitions
- `world_data/skills/` — Passive tree, jewels, skill gems
- `world_data/templates/` — Item and recipe templates

---

## Next Steps

The project is complete through Phase 15. Potential future enhancements:
- Hardcore ladder system
- Guild vs Guild battles
- Player trading market
- Seasonal leagues
- Additional zones and acts
- Procedural quest generation
