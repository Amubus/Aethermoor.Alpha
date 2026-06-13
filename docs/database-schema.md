# Aethermoor - Database Schema

## Overview

Aethermoor uses a relational SQL database for structured player data. World content is stored in JSON files (see `/world_data/`).

---

## Tables

### users

Player account information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique user identifier |
| username | VARCHAR(20) | UNIQUE, NOT NULL | Login username |
| email | VARCHAR(255) | UNIQUE, NOT NULL | Account email |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt hashed password |
| status | ENUM | DEFAULT 'active' | active, banned, suspended |
| created_at | TIMESTAMP | DEFAULT NOW() | Account creation date |
| last_login | TIMESTAMP | NULL | Last login timestamp |
| ip_address | VARCHAR(45) | NULL | Last login IP |

**Indexes:**
- `idx_users_username` (username)
- `idx_users_email` (email)
- `idx_users_status` (status)

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    status ENUM('active', 'banned', 'suspended') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT NOW(),
    last_login TIMESTAMP,
    ip_address VARCHAR(45)
);
```

---

### characters

Player characters.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique character identifier |
| user_id | UUID | FK → users.id, NOT NULL | Owner |
| name | VARCHAR(20) | UNIQUE, NOT NULL | Character name |
| class | ENUM | NOT NULL | warrior, ranger, mage, necromancer, rogue, paladin, druid, engineer |
| level | INT | DEFAULT 1, CHECK (1-50) | Character level |
| experience | BIGINT | DEFAULT 0 | Current XP |
| health_current | INT | DEFAULT 100 | Current HP |
| health_max | INT | DEFAULT 100 | Max HP |
| mana_current | INT | DEFAULT 50 | Current MP |
| mana_max | INT | DEFAULT 50 | Max MP |
| strength | INT | DEFAULT 5 | STR stat |
| dexterity | INT | DEFAULT 5 | DEX stat |
| intelligence | INT | DEFAULT 5 | INT stat |
| gold | BIGINT | DEFAULT 0 | Currency |
| zone_id | VARCHAR(50) | DEFAULT 'coastal_village' | Current zone |
| position_x | INT | DEFAULT 50 | X coordinate |
| position_y | INT | DEFAULT 30 | Y coordinate |
| is_alive | BOOLEAN | DEFAULT true | Alive/dead state |
| created_at | TIMESTAMP | DEFAULT NOW() | Creation date |
| last_active | TIMESTAMP | DEFAULT NOW() | Last activity |

**Indexes:**
- `idx_characters_user_id` (user_id)
- `idx_characters_name` (name)
- `idx_characters_class` (class)
- `idx_characters_level` (level)

```sql
CREATE TABLE characters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(20) UNIQUE NOT NULL,
    class ENUM('warrior', 'ranger', 'mage', 'necromancer', 'rogue', 'paladin', 'druid', 'engineer') NOT NULL,
    level INT DEFAULT 1 CHECK (level BETWEEN 1 AND 50),
    experience BIGINT DEFAULT 0,
    health_current INT DEFAULT 100,
    health_max INT DEFAULT 100,
    mana_current INT DEFAULT 50,
    mana_max INT DEFAULT 50,
    strength INT DEFAULT 5,
    dexterity INT DEFAULT 5,
    intelligence INT DEFAULT 5,
    gold BIGINT DEFAULT 0,
    zone_id VARCHAR(50) DEFAULT 'coastal_village',
    position_x INT DEFAULT 50,
    position_y INT DEFAULT 30,
    is_alive BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    last_active TIMESTAMP DEFAULT NOW()
);
```

---

### inventory

Character inventory items.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Item instance ID |
| character_id | UUID | FK → characters.id, NOT NULL | Owner |
| template_id | VARCHAR(100) | NOT NULL | References items.json template |
| quantity | INT | DEFAULT 1 | Stack quantity |
| slot | VARCHAR(20) | NULL | Equipment slot (null = backpack) |
| socketed_gems | JSON | NULL | Array of socketed gem IDs |
| modifiers | JSON | NULL | Array of random modifiers |
| is_corrupted | BOOLEAN | DEFAULT false | Corruption state |
| is_deleted | BOOLEAN | DEFAULT false | Soft delete flag |
| created_at | TIMESTAMP | DEFAULT NOW() | Acquisition date |

**Indexes:**
- `idx_inventory_character_id` (character_id)
- `idx_inventory_template_id` (template_id)
- `idx_inventory_slot` (slot)

```sql
CREATE TABLE inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID REFERENCES characters(id) ON DELETE CASCADE,
    template_id VARCHAR(100) NOT NULL,
    quantity INT DEFAULT 1,
    slot VARCHAR(20),
    socketed_gems JSON,
    modifiers JSON,
    is_corrupted BOOLEAN DEFAULT false,
    is_deleted BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);
```

---

### skills

Character skill gems.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Skill instance ID |
| character_id | UUID | FK → characters.id, NOT NULL | Owner |
| gem_id | VARCHAR(100) | NOT NULL | References skills.json gem ID |
| level | INT | DEFAULT 1 | Gem level |
| experience | BIGINT | DEFAULT 0 | Gem XP |
| socketed_in | UUID | FK → inventory.id, NULL | Parent item |
| linked_supports | JSON | NULL | Array of linked support gem IDs |

**Indexes:**
- `idx_skills_character_id` (character_id)
- `idx_skills_gem_id` (gem_id)

---

### quests

Character quest progress.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Quest progress ID |
| character_id | UUID | FK → characters.id, NOT NULL | Owner |
| quest_id | VARCHAR(100) | NOT NULL | References quests.json quest ID |
| status | ENUM | DEFAULT 'active' | active, completed, failed |
| progress | JSON | NULL | Objective progress data |
| started_at | TIMESTAMP | DEFAULT NOW() | Accept date |
| completed_at | TIMESTAMP | NULL | Completion date |

**Indexes:**
- `idx_quests_character_id` (character_id)
- `idx_quests_quest_id` (quest_id)
- `idx_quests_status` (status)

---

### faction_reputation

Character faction standing.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Reputation ID |
| character_id | UUID | FK → characters.id, NOT NULL | Owner |
| faction_id | VARCHAR(50) | NOT NULL | Faction ID |
| reputation | INT | DEFAULT 0 | Reputation points |
| UNIQUE | (character_id, faction_id) | | One row per character-faction |

**Indexes:**
- `idx_faction_character_id` (character_id)
- `idx_faction_faction_id` (faction_id)

---

### proficiency

Character proficiency levels.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Proficiency ID |
| character_id | UUID | FK → characters.id, NOT NULL | Owner |
| type | ENUM | NOT NULL | alchemy, blacksmithing, leatherworking, enchanting, cooking, herbalism, mining |
| level | INT | DEFAULT 0 | Proficiency level (0-5) |
| experience | BIGINT | DEFAULT 0 | Proficiency XP |
| UNIQUE | (character_id, type) | | One row per character-proficiency |

---

### transactions

Transaction log for crash recovery.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Transaction ID |
| timestamp | TIMESTAMP | DEFAULT NOW() | Transaction time |
| character_id | UUID | FK → characters.id | Affected character |
| action | VARCHAR(50) | NOT NULL | Type of action |
| data | JSON | NOT NULL | Action data |
| status | ENUM | DEFAULT 'pending' | pending, completed, failed |

**Indexes:**
- `idx_transactions_character_id` (character_id)
- `idx_transactions_timestamp` (timestamp)
- `idx_transactions_status` (status)

```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMP DEFAULT NOW(),
    character_id UUID REFERENCES characters(id),
    action VARCHAR(50) NOT NULL,
    data JSON NOT NULL,
    status ENUM('pending', 'completed', 'failed') DEFAULT 'pending'
);
```

---

### chat_messages

Chat message history.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Message ID |
| sender_id | UUID | FK → characters.id | Sender |
| channel | VARCHAR(50) | NOT NULL | Chat channel |
| message | TEXT | NOT NULL | Message content |
| timestamp | TIMESTAMP | DEFAULT NOW() | Send time |
| is_deleted | BOOLEAN | DEFAULT false | Moderation flag |

**Indexes:**
- `idx_chat_channel` (channel, timestamp)
- `idx_chat_sender` (sender_id)

---

### bug_reports

Player-submitted bug reports.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Report ID |
| user_id | UUID | FK → users.id | Reporter |
| category | ENUM | NOT NULL | combat, quest, item, ui, performance, other |
| description | TEXT | NOT NULL | Bug description |
| steps_to_reproduce | TEXT | NULL | Reproduction steps |
| status | ENUM | DEFAULT 'open' | open, investigating, fixed, closed |
| created_at | TIMESTAMP | DEFAULT NOW() | Report date |
| admin_notes | TEXT | NULL | Internal notes |

---

### sessions

Active user sessions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Session ID |
| user_id | UUID | FK → users.id, NOT NULL | Owner |
| token_hash | VARCHAR(255) | UNIQUE, NOT NULL | Hashed session token |
| expires_at | TIMESTAMP | NOT NULL | Expiration time |
| ip_address | VARCHAR(45) | NULL | Session IP |
| created_at | TIMESTAMP | DEFAULT NOW() | Creation time |

**Indexes:**
- `idx_sessions_token` (token_hash)
- `idx_sessions_expires` (expires_at)

---

## Relationships Diagram

```
users ──1:N── characters ──1:N── inventory
    │              │               │
    │              ├──1:N── skills │
    │              ├──1:N── quests │
    │              ├──1:N── faction_reputation
    │              ├──1:N── proficiency
    │              └──1:N── transactions
    │
    ├──1:N── sessions
    └──1:N── bug_reports

chat_messages ──N:1── characters (sender)
```

---

## Example Queries

### Get character with full stats
```sql
SELECT c.*, u.username
FROM characters c
JOIN users u ON c.user_id = u.id
WHERE c.id = 'character-uuid';
```

### Get character inventory with item details
```sql
SELECT i.*, i.template_id as item_template
FROM inventory i
WHERE i.character_id = 'character-uuid' AND i.is_deleted = false
ORDER BY i.slot, i.created_at;
```

### Get quest progress
```sql
SELECT q.*, q.quest_id as quest_template_id
FROM quests q
WHERE q.character_id = 'character-uuid' AND q.status = 'active';
```

### Get faction standings
```sql
SELECT f.faction_id, f.reputation
FROM faction_reputation f
WHERE f.character_id = 'character-uuid'
ORDER BY f.reputation DESC;
```

### Get pending transactions (crash recovery)
```sql
SELECT * FROM transactions
WHERE status = 'pending'
ORDER BY timestamp ASC;
```

### Get active sessions
```sql
SELECT s.*, u.username
FROM sessions s
JOIN users u ON s.user_id = u.id
WHERE s.expires_at > NOW();
```

### Get bug reports by status
```sql
SELECT br.*, u.username as reporter
FROM bug_reports br
JOIN users u ON br.user_id = u.id
WHERE br.status = 'open'
ORDER BY br.created_at DESC;
```
