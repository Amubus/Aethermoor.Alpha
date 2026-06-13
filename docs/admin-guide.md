# Aethermoor - Admin Panel Guide

## Overview

The Admin Panel provides comprehensive tools for managing the Aethermoor game server. Access it at `https://admin.aethermoor.com` or your admin URL.

---

## Authentication

1. Navigate to the admin panel URL
2. Enter your admin credentials
3. Complete 2FA if enabled
4. You'll be redirected to the dashboard

**Security Note:** Admin accounts should use strong passwords and 2FA. Never share admin credentials.

---

## Dashboard

The dashboard provides an overview of:
- Total registered users
- Active players (online now)
- Total characters created
- Server uptime
- Recent bug reports
- Server performance metrics (CPU, memory, connections)

---

## User Management

### Viewing Users
- Navigate to **Users** in the sidebar
- Search by username, email, or user ID
- Filter by status (active, banned, suspended)
- Pagination controls for large user lists

### User Actions
| Action | Description |
|--------|-------------|
| **View Details** | See registration date, last login, IP history |
| **View Characters** | List all characters owned by the user |
| **Ban User** | Temporarily or permanently ban the account |
| **Suspend User** | Temporary suspension with reason |
| **Reset Password** | Force password reset for the user |
| **Delete User** | Permanently delete (requires confirmation) |

### Ban Dialog
```
Ban User: [username]
Reason: [text input]
Duration: [dropdown: 1 hour, 24 hours, 7 days, 30 days, Permanent]
Notify User: [checkbox]
```

---

## Character Management

### Viewing Characters
- Navigate to **Characters** in the sidebar
- Search by character name, owner, or class
- Filter by level, zone, or status

### Character Actions
| Action | Description |
|--------|-------------|
| **View Details** | Full character stats, inventory, quest progress |
| **Edit Stats** | Modify level, experience, stats (with audit log) |
| **Reset Character** | Reset to level 1, keep items |
| **Teleport** | Move character to a different zone |
| **Revive** | Bring dead character back to life |
| **Delete Character** | Permanent deletion (requires confirmation) |

### Inventory Editor
- View all items in character's inventory
- Add or remove items
- Modify item modifiers
- Corrupt or un-corrupt items
- View equipped items and their stats

---

## Item Management

### Item Database
- Browse all item templates from `/world_data/templates/items.json`
- Search by name, type, or required level
- View full item details including modifiers and drop locations

### Item Actions
| Action | Description |
|--------|-------------|
| **View Details** | Full item template data |
| **Grant to Player** | Give item to a specific character |
| **Edit Template** | Modify item properties (updates world data) |
| **View Drop Locations** | See which monsters/zones drop this item |

### Bulk Item Grant
```
Grant Items to Player
Character: [search/select]
Items: [multi-select from item database]
Quantity: [number]
Reason: [text input for audit log]
```

---

## Bug Reports

### Viewing Reports
- Navigate to **Bug Reports** in the sidebar
- Filter by category, status, or date
- Sort by priority or creation date

### Bug Report Details
Each report shows:
- Reporter username
- Category (combat, quest, item, UI, performance, other)
- Description and steps to reproduce
- Character involved (if applicable)
- Timestamp
- Admin notes and status history

### Bug Actions
| Action | Description |
|--------|-------------|
| **Change Status** | Open → Investigating → Fixed → Closed |
| **Add Notes** | Internal notes visible only to admins |
| **Assign** | Assign to specific admin for investigation |
| **Reply to Reporter** | Send update to the reporting user |
| **Close** | Mark as resolved with resolution notes |

---

## Chat Monitoring

### Live Chat View
- Navigate to **Chat Monitoring** in the sidebar
- View all active chat channels in real-time
- Filter by channel (global, trade, guild, party, zone)

### Chat Actions
| Action | Description |
|--------|-------------|
| **Delete Message** | Remove inappropriate message |
| **Mute User** | Temporarily prevent user from chatting |
| **View User History** | See user's recent chat messages |
| **Search Messages** | Search chat history by keyword or user |

### Chat Filters
Configure automatic filters for:
- Profanity
- Personal information (emails, phone numbers)
- Spam detection
- Custom keyword blacklist

---

## Server Settings

### General Settings
| Setting | Description | Default |
|---------|-------------|---------|
| **Server Name** | Display name | Aethermoor |
| **Maintenance Mode** | Disable player logins | Off |
| **Max Players** | Maximum concurrent players | 100 |
| **Max Characters Per Account** | Character limit | 4 |

### Game Settings
| Setting | Description | Default |
|---------|-------------|---------|
| **EXP Multiplier** | Experience gain multiplier | 1.0x |
| **Drop Rate Multiplier** | Item drop rate multiplier | 1.0x |
| **Gold Multiplier** | Gold drop multiplier | 1.0x |
| **Respawn Rate Multiplier** | Monster respawn speed | 1.0x |

### Event Settings
| Setting | Description |
|---------|-------------|
| **Force Event** | Trigger a world event immediately |
| **Disable Events** | Temporarily disable world events |
| **Event Schedule** | View and modify event cooldowns |

### Apply Settings
Changes take effect immediately for most settings. Some require a server restart:
- Max Players
- Database connection changes
- Encryption key changes

---

## Model Generator

### Purpose
The Model Generator creates database models and API routes from JSON schemas.

### Usage
1. Navigate to **Model Generator** in the sidebar
2. Upload or paste a JSON schema
3. Configure options:
   - Table name
   - Primary key type (UUID, auto-increment)
   - Timestamps (created_at, updated_at)
   - Soft deletes
4. Generate and preview the output
5. Download or apply directly to the codebase

### Output
- SQL CREATE TABLE statement
- Node.js model class
- API route handlers (CRUD)
- Validation schema

---

## Skin Manager

### Purpose
Manage character appearance options and skins.

### Features
| Feature | Description |
|---------|-------------|
| **Upload Skin** | Upload new skin image files |
| **Preview Skin** | See how skin looks on character model |
| **Assign to Class** | Restrict skin to specific classes |
| **Set Rarity** | Common, Uncommon, Rare, Epic, Legendary |
| **Set Price** | Gold cost or faction reputation requirement |
| **Enable/Disable** | Toggle skin availability |

### Skin Categories
- Hair styles and colors
- Skin tones
- Armor appearances
- Weapon appearances
- Pet skins
- Mount skins

---

## Audit Log

All admin actions are logged for accountability:

```
[2024-01-15 14:30:00] Admin "admin_user" banned user "cheater123"
  Reason: "Using exploit to duplicate items"
  Duration: Permanent
  IP: 192.168.1.100

[2024-01-15 14:35:00] Admin "admin_user" granted item "sword_voidblade" to character "Hero"
  Reason: "Compensation for server crash item loss"
  Transaction ID: abc-123-def
```

### Audit Log Features
- Searchable by admin, action type, or target
- Filter by date range
- Export to CSV
- Cannot be deleted or modified

---

## Quick Reference

### Keyboard Shortcuts
| Shortcut | Action |
|----------|--------|
| `Ctrl+K` | Quick search |
| `Ctrl+B` | Go to bug reports |
| `Ctrl+U` | Go to users |
| `Ctrl+C` | Go to characters |
| `Esc` | Close modal |

### Common Tasks
| Task | Location |
|------|----------|
| Ban a player | Users → Search → Ban |
| Fix a character | Characters → Search → Edit |
| Give an item | Item Management → Grant to Player |
| Check bug report | Bug Reports → Search → View |
| Monitor chat | Chat Monitoring → Select Channel |
| Change server settings | Server Settings → Edit |
