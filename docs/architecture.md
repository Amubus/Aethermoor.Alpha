# Aethermoor - System Architecture

## Overview

Aethermoor is a browser-based roguelike RPG built with a three-pillar architecture: **Server**, **Client**, and **Admin Panel**. The system uses a hybrid storage approach combining SQL databases with file-based JSON data for world content.

## Three Pillar Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AETHERMOOR SYSTEM                        │
├──────────────┬──────────────┬───────────────────────────────┤
│   SERVER     │   CLIENT     │        ADMIN PANEL             │
│              │              │                                │
│ ┌──────────┐ │ ┌──────────┐ │ ┌───────────────────────────┐ │
│ │Login Srv │ │ │Web Client│ │ │ User Management           │ │
│ └──────────┘ │ └──────────┘ │ │ Character Management      │ │
│ ┌──────────┐ │ ┌──────────┐ │ │ Item Management           │ │
│ │Game Srv  │◄┤►│Game Engine│ │ │ Bug Reports               │ │
│ └──────────┘ │ └──────────┘ │ │ Chat Monitoring           │ │
│ ┌──────────┐ │ ┌──────────┐ │ │ Server Settings           │ │
│ │Chat Srv  │ │ │ UI System │ │ │ Model Generator           │ │
│ └──────────┘ │ └──────────┘ │ │ Skin Manager              │ │
└──────────────┴──────────────┴───────────────────────────────┘
         │              │              │
         └──────────────┼──────────────┘
                        │
              ┌─────────┴─────────┐
              │   HYBRID STORAGE   │
              │  SQL + File-based │
              └───────────────────┘
```

## Server Architecture

### Server Separation

The system uses three separate servers for isolation and scalability:

1. **Login Server** (`/server/login`)
   - Handles authentication, registration, session management
   - RSA/AES encrypted communication
   - Rate limiting and brute force protection
   - Connects to SQL database for user accounts

2. **Game Server** (`/server/game`)
   - Core game logic: combat, movement, inventory, quests
   - Monster spawning, AI, loot generation
   - Real-time game state management
   - Crash recovery with transaction logging
   - Reads world data from `/world_data/` JSON files

3. **Chat Server** (`/server/chat`)
   - Real-time messaging, guild chat, trade chat
   - Chat filtering and moderation
   - WebSocket-based communication
   - Message persistence in SQL

### Communication Flow

```
Client ──WebSocket──► Login Server ──auth──► Game Server
   │                      │                    │
   │                  Session               Game State
   │                      │                    │
   └──────WebSocket───────┴────Chat Server─────┘
```

## Technology Stack

| Component | Technology |
|-----------|-----------|
| Backend | Python Flask with Flask-SocketIO |
| Database | SQLite with WAL mode (shared hosting compatible) |
| File Storage | JSON files (world data) |
| Real-time | WebSocket (Flask-SocketIO) |
| Encryption | RSA-2048 + AES-256-GCM |
| Frontend | HTML5 Canvas + Vanilla JavaScript |
| Admin Panel | Vanilla JavaScript with custom components |
| Deployment | Shared hosting compatible (Python 3.8+) |

## Hybrid Storage System

### SQL Database (Structured Data)
- User accounts and authentication
- Character data and progression
- Inventory and equipment
- Transaction logs
- Chat messages
- Bug reports
- Admin actions

### File-based JSON (World Data)
- Item templates (`/world_data/templates/items.json`)
- Monster definitions (`/world_data/templates/monsters.json`)
- Skill gems (`/world_data/templates/skills.json`)
- Recipes (`/world_data/templates/recipes.json`)
- Zone definitions (`/world_data/zones/zone_definitions.json`)
- Quests (`/world_data/quests/`)
- NPCs (`/world_data/npcs/`)
- Factions (`/world_data/factions/`)
- Events (`/world_data/events/`)
- Dialogue (`/world_data/dialogue/`)
- Story content (`/world_data/story/`)

**Rationale**: World data changes infrequently and benefits from file-based versioning, easy modding, and no database migration overhead. Player data requires ACID transactions and relational queries.

## Encryption Architecture

```
┌──────────┐     RSA-2048      ┌──────────┐
│  Client  │ ──Key Exchange──► │  Server  │
│          │                   │          │
│          │ ◄──Public Key──── │          │
│          │                   │          │
│ AES Key  │ ──RSA Encrypt──►  │          │
│          │                   │          │
│          │ ◄──AES Session─── │          │
│          │                   │          │
│  Data    │ ◄─AES-256-GCM──►  │  Data    │
└──────────┘                   └──────────┘
```

- **RSA-2048**: Used for initial key exchange and session token encryption
- **AES-256-GCM**: Used for all subsequent communication (authenticated encryption)
- **Key Rotation**: Session keys rotate every 30 minutes
- **Password Hashing**: bcrypt with cost factor 12

## Crash Recovery System

### Transaction Log
Every game action is logged before execution:
```json
{
  "transaction_id": "uuid",
  "timestamp": "ISO8601",
  "player_id": "uuid",
  "action": "item_trade",
  "data": {"from": "item_id", "to": "player_id", "amount": 1},
  "status": "pending"
}
```

### Recovery Process
1. On server restart, read pending transactions from log
2. Verify each transaction against current game state
3. Replay confirmed transactions, discard invalid ones
4. Notify affected players of any item losses
5. Mark all transactions as resolved

### Item Loss Prevention
- All item transfers are atomic (both sides succeed or both fail)
- Items are never deleted, only marked as `deleted: true`
- 7-day grace period for recovering lost items
- Admin can restore items from transaction logs

## Directory Structure

```
C:\
├── backend/            # Python Flask backend
│   ├── servers/        # Server assembly (app.py, game_server.py)
│   ├── routes/          # API endpoints (26 modules)
│   ├── models/         # Database models (18 files)
│   ├── engine/         # Game logic (21 modules)
│   ├── utils/          # Utilities (6 modules)
│   └── world_data/     # Symlink or copy of world_data
├── frontend/            # Game client (HTML5 Canvas)
│   ├── index.html      # Main game page
│   ├── css/            # Styles
│   └── js/             # Game engine and UI (38 modules)
├── admin/              # Admin panel
│   ├── index.html      # Dashboard
│   └── js/             # Admin modules
├── website/            # Front-of-house (landing, forum, account)
├── world_data/         # File-based world content (JSON)
│   ├── templates/      # Item, monster, skill, recipe templates
│   ├── monsters/       # Zone-specific monster configs
│   ├── gathering/      # Plants and minerals
│   ├── npcs/           # NPC definitions
│   ├── quests/         # Quest definitions
│   ├── dialogue/       # NPC and combat dialogue
│   ├── story/          # Acts, cutscenes, codex
│   ├── factions/       # Faction definitions
│   ├── vendors/        # Vendor definitions
│   ├── respawn/        # Respawn configurations
│   ├── zones/          # Zone definitions
│   ├── dungeons/       # Dungeon templates
│   ├── skills/         # Skill gems, passive tree, jewels
│   └── events/         # World events
└── docs/               # Documentation (10 files)
```

## Data Flow

```
Player Action → Client → WebSocket → Game Server
                                        │
                              ┌─────────┴─────────┐
                              │                   │
                        SQL Database        JSON World Data
                        (player data)       (templates/configs)
                              │                   │
                              └─────────┬─────────┘
                                        │
                              Game State Update
                                        │
                              WebSocket → Client
```

## Scalability Considerations

- **Horizontal Scaling**: Game servers can be sharded by zone
- **Load Balancing**: Login server distributes players across game servers
- **Stateless Login**: Login server can be replicated freely
- **Chat Federation**: Chat servers can communicate across instances
- **File Caching**: JSON world data is cached in memory on server start
