# Aethermoor - Roguelike ARPG

A lightweight, sprite-based roguelike action RPG with deep class customization, minion armies, procedural worlds, and a rich crafting system.

## Tech Stack

- **Backend**: Python Flask + SQLite (shared hosting compatible)
- **Frontend**: HTML5 Canvas + Vanilla JavaScript
- **Admin Panel**: Vanilla JavaScript with custom components
- **Website**: Static HTML/CSS/JS with API integration

## Quick Start

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your configuration
python app.py
```

### Frontend

Open `frontend/index.html` in a browser, or serve it:

```bash
cd frontend
python -m http.server 8080
```

### Admin Panel

Open `admin/index.html` in a browser (requires admin credentials).

## Project Structure

```
├── backend/           # Python Flask backend (98 files)
│   ├── config.py      # Configuration
│   ├── database.py    # SQLite setup with WAL mode
│   ├── models/        # Database models (18 files)
│   ├── routes/        # API endpoints (26 files)
│   ├── engine/        # Game logic (21 files)
│   ├── utils/         # Utilities (6 files)
│   └── servers/       # Server assembly (4 files)
├── frontend/          # Game client (59 files)
│   ├── index.html     # Main game page
│   ├── css/           # Styles
│   ├── js/            # Game engine and UI
│   └── assets/        # Sprites, tiles, audio
├── admin/             # Admin panel (20 files)
│   ├── index.html     # Dashboard
│   ├── js/            # Admin modules
│   └── components/    # Reusable components
├── website/           # Front-of-house (34 files)
│   ├── index.html     # Landing page
│   ├── forum/         # Community forum
│   ├── support/       # Support & tickets
│   └── account/       # Account management
├── world_data/        # File-based game data (39 files)
│   ├── templates/     # Item, monster, skill, recipe templates
│   ├── monsters/      # Zone-specific monster configs
│   ├── gathering/     # Plants and minerals
│   ├── npcs/          # NPC definitions
│   ├── quests/        # Main story and side quests
│   ├── dialogue/      # Combat lines and NPC dialogue
│   ├── story/         # Acts, cutscenes, codex
│   ├── factions/      # Faction definitions
│   ├── vendors/       # Vendor definitions
│   ├── respawn/       # Zone respawn configs
│   ├── zones/         # Zone definitions
│   ├── dungeons/      # Dungeon templates
│   └── events/        # World event definitions
└── docs/              # Documentation (9 files)
```

## Features

- **8 Base Classes** with dual-class and ascendancy system
- **168+ Skill Gems** across all categories
- **Procedural World** with 12 zones, 4 acts, 100-floor rift
- **Deep Crafting** with PoE-inspired orb system
- **Minion Army** with equipment, skills, and AI
- **Item Filters** with auto-pickup and market value integration
- **Guild System** with missions and shared content
- **Gathering & Proficiency** (herbalism, mining, cooking, fishing, etc.)
- **Player Housing** with decorations and crafting stations
- **Full Admin Panel** with model generator, skin manager, and moderation tools

## Documentation

See the `docs/` folder for detailed guides:
- [Architecture](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [Game Design](docs/game-design.md)
- [Database Schema](docs/database-schema.md)
- [Deployment](docs/deployment.md)
- [Admin Guide](docs/admin-guide.md)
- [Security](docs/security.md)
- [Crash Recovery](docs/crash-recovery.md)
- [Modding Guide](docs/modding-guide.md)

## License

All rights reserved.
