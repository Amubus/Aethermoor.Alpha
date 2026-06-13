# Aethermoor - API Reference

## Authentication

All API endpoints (except login/register) require authentication via session token.

```
Authorization: Bearer <session_token>
```

Session tokens are obtained from the Login Server and are valid for 30 minutes.

---

## Login Server API

Base URL: `https://api.aethermoor.com/auth`

### POST /auth/register

Register a new account.

**Request Body:**
```json
{
  "username": "string (3-20 chars, alphanumeric + underscore)",
  "email": "string (valid email)",
  "password": "string (min 8 chars, must contain uppercase, lowercase, number)"
}
```

**Response (201):**
```json
{
  "success": true,
  "user_id": "uuid",
  "message": "Account created successfully"
}
```

**Error Codes:**
| Code | Description |
|------|------------|
| 400 | Invalid input format |
| 409 | Username or email already exists |
| 429 | Rate limit exceeded (5 attempts per minute) |

---

### POST /auth/login

Authenticate and receive session token.

**Request Body:**
```json
{
  "username": "string",
  "password": "string",
  "public_key": "string (RSA public key for encryption)"
}
```

**Response (200):**
```json
{
  "success": true,
  "session_token": "string (encrypted with client public key)",
  "expires_at": "ISO8601",
  "user_id": "uuid"
}
```

**Error Codes:**
| Code | Description |
|------|------------|
| 401 | Invalid credentials |
| 429 | Rate limit exceeded (10 attempts per 15 minutes) |
| 403 | Account locked |

---

### POST /auth/logout

Invalidate session.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "message": "Session invalidated"
}
```

---

### POST /auth/refresh

Refresh session token.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "session_token": "string (new token)",
  "expires_at": "ISO8601"
}
```

---

## Game Server API

Base URL: `https://api.aethermoor.com/game`

### Character Management

#### GET /game/characters

List all characters for the authenticated user.

**Response (200):**
```json
{
  "characters": [
    {
      "id": "uuid",
      "name": "string",
      "class": "warrior|ranger|mage|necromancer|rogue|paladin|druid|engineer",
      "level": "number",
      "zone": "string",
      "created_at": "ISO8601"
    }
  ]
}
```

#### POST /game/characters

Create a new character.

**Request Body:**
```json
{
  "name": "string (3-20 chars)",
  "class": "string (one of 8 classes)",
  "appearance": {
    "skin_color": "string",
    "hair_style": "string",
    "hair_color": "string"
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "character_id": "uuid",
  "starting_zone": "coastal_village"
}
```

**Error Codes:**
| Code | Description |
|------|------------|
| 400 | Invalid character name or class |
| 403 | Maximum characters reached (4 per account) |
| 409 | Character name already exists |

#### GET /game/characters/:id

Get character details.

**Response (200):**
```json
{
  "id": "uuid",
  "name": "string",
  "class": "string",
  "level": "number",
  "experience": "number",
  "health": {"current": "number", "max": "number"},
  "mana": {"current": "number", "max": "number"},
  "stats": {
    "strength": "number",
    "dexterity": "number",
    "intelligence": "number"
  },
  "resistances": {
    "fire": "number",
    "cold": "number",
    "lightning": "number",
    "chaos": "number",
    "physical": "number"
  },
  "position": {"zone": "string", "x": "number", "y": "number"},
  "inventory_count": "number",
  "gold": "number",
  "faction_reputation": [{"faction": "string", "reputation": "number"}]
}
```

---

### Inventory

#### GET /game/characters/:id/inventory

Get character inventory.

**Response (200):**
```json
{
  "inventory": [
    {
      "instance_id": "uuid",
      "template_id": "string",
      "name": "string",
      "quantity": "number",
      "socketed_gems": ["string"],
      "modifiers": [{"stat": "string", "value": "number"}],
      "is_corrupted": "boolean"
    }
  ],
  "capacity": "number",
  "gold": "number"
}
```

#### POST /game/characters/:id/inventory/equip

Equip an item.

**Request Body:**
```json
{
  "instance_id": "uuid",
  "slot": "weapon|body|head|gloves|boots|shield|jewel_1|jewel_2"
}
```

**Response (200):**
```json
{
  "success": true,
  "equipped": {"instance_id": "uuid", "slot": "string"},
  "stats_updated": {"strength": "number", "dexterity": "number", "intelligence": "number"}
}
```

#### POST /game/characters/:id/inventory/use

Use a consumable item.

**Request Body:**
```json
{
  "instance_id": "uuid"
}
```

**Response (200):**
```json
{
  "success": true,
  "effect": {"type": "string", "value": "number", "duration": "number"},
  "remaining_quantity": "number"
}
```

---

### Combat

#### POST /game/combat/attack

Attack a target.

**Request Body:**
```json
{
  "character_id": "uuid",
  "target_id": "string (monster or player)",
  "skill_id": "string (optional, defaults to basic attack)"
}
```

**Response (200):**
```json
{
  "hit": "boolean",
  "critical": "boolean",
  "damage": "number",
  "damage_type": "physical|fire|cold|lightning|chaos",
  "target_hp": {"current": "number", "max": "number"},
  "target_dead": "boolean",
  "loot": [{"instance_id": "uuid", "name": "string"}]
}
```

---

### Skills

#### GET /game/characters/:id/skills

Get character skills and gems.

**Response (200):**
```json
{
  "active_skills": [
    {
      "gem_id": "string",
      "name": "string",
      "level": "number",
      "max_level": "number",
      "experience": "number",
      "socketed_in": "string (item instance_id)",
      "supports": ["string (support gem ids)"]
    }
  ],
  "passive_points": "number",
  "passive_tree": [{"node_id": "string", "allocated": "boolean"}]
}
```

---

### Quests

#### GET /game/characters/:id/quests

Get active and completed quests.

**Response (200):**
```json
{
  "active_quests": [
    {
      "quest_id": "string",
      "name": "string",
      "objectives": [
        {"description": "string", "current": "number", "required": "number", "complete": "boolean"}
      ],
      "progress_percent": "number"
    }
  ],
  "completed_quests": ["string (quest ids)"]
}
```

#### POST /game/quests/:id/accept

Accept a quest.

**Response (200):**
```json
{
  "success": true,
  "quest": {"quest_id": "string", "name": "string", "objectives": []}
}
```

---

### Trading

#### POST /game/trade/initiate

Initiate a trade with another player.

**Request Body:**
```json
{
  "from_character": "uuid",
  "to_character": "uuid"
}
```

**Response (200):**
```json
{
  "trade_id": "uuid",
  "status": "pending"
}
```

#### POST /game/trade/:id/offer

Add items to trade.

**Request Body:**
```json
{
  "character_id": "uuid",
  "items": [{"instance_id": "uuid", "quantity": "number"}],
  "gold": "number"
}
```

#### POST /game/trade/:id/accept

Accept the trade.

**Response (200):**
```json
{
  "success": true,
  "trade_completed": true,
  "items_received": ["string"],
  "gold_received": "number"
}
```

---

## Chat Server API

Base URL: `wss://chat.aethermoor.com`

### WebSocket Events

#### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `chat:send` | `{channel, message}` | Send a chat message |
| `chat:join` | `{channel}` | Join a chat channel |
| `chat:leave` | `{channel}` | Leave a chat channel |
| `whisper:send` | `{target, message}` | Send private message |

#### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `chat:message` | `{sender, channel, message, timestamp}` | Received chat message |
| `whisper:message` | `{sender, message, timestamp}` | Received whisper |
| `chat:system` | `{message}` | System notification |
| `chat:error` | `{code, message}` | Error notification |

### Chat Channels

| Channel | Description | Access |
|---------|------------|--------|
| `global` | Server-wide chat | All players |
| `trade` | Trading chat | All players |
| `guild` | Guild chat | Guild members only |
| `party` | Party chat | Party members only |
| `zone:{zone_id}` | Zone-specific chat | Players in zone |

---

## Admin API

Base URL: `https://api.aethermoor.com/admin`

All admin endpoints require admin authentication.

### User Management

#### GET /admin/users

List all users with pagination.

**Query Parameters:** `page`, `limit`, `search`, `status`

**Response (200):**
```json
{
  "users": [{"id": "uuid", "username": "string", "email": "string", "status": "active|banned|suspended", "created_at": "ISO8601"}],
  "total": "number",
  "page": "number",
  "pages": "number"
}
```

#### POST /admin/users/:id/ban

Ban a user.

**Request Body:**
```json
{
  "reason": "string",
  "duration": "number (hours, 0 for permanent)"
}
```

### Character Management

#### GET /admin/characters/:id

Get full character data including inventory.

#### POST /admin/characters/:id/restore

Restore a character from backup.

### Server Settings

#### GET /admin/settings

Get current server settings.

#### PUT /admin/settings

Update server settings.

**Request Body:**
```json
{
  "exp_multiplier": "number",
  "drop_rate_multiplier": "number",
  "maintenance_mode": "boolean",
  "max_players": "number"
}
```
