# Monster Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The Monster Builder creates and manages monster templates. Stat configuration, AI behaviour, skill assignment, loot tables, difficulty scaling, and boss configuration are all managed here.

All endpoints require `admin_level >= 2`.

---

## Monster Templates

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/monsters` | List monsters |
| GET | `/api/admin/builder/monsters/{key}` | Get monster detail |
| POST | `/api/admin/builder/monsters` | Create monster |
| PUT | `/api/admin/builder/monsters/{key}` | Update monster |
| DELETE | `/api/admin/builder/monsters/{key}` | Delete monster |
| POST | `/api/admin/builder/monsters/{key}/clone` | Clone monster |
| POST | `/api/admin/builder/monsters/{key}/publish` | Publish monster |

### Create Monster

```json
POST /api/admin/builder/monsters
{
  "monster_key": "forest_troll",
  "name": "Forest Troll",
  "level": 6,
  "max_hp": 320,
  "damage": 28,
  "armor": 15,
  "xp_reward": 180,
  "gold_reward_min": 5,
  "gold_reward_max": 15,
  "ai_type": "aggressive",
  "loot_table": {
    "drops": [
      { "template_key": "troll_hide", "chance": 0.6 },
      { "template_key": "troll_tooth", "chance": 0.2 }
    ]
  },
  "metadata": { "size": "large", "sound": "troll_roar" }
}
```

### Publish Monster

Moves the monster to `status = 'published'` and upserts it into `monster_templates`. The combat system picks it up immediately on the next spawn cycle.

```json
POST /api/admin/builder/monsters/{key}/publish
{}
```

### Clone Monster

Creates a copy under a new key. Also copies assigned skills.

```json
POST /api/admin/builder/monsters/{key}/clone
{
  "new_key": "forest_troll_elder",
  "new_name": "Elder Forest Troll"
}
```

---

## AI Assignment

AI configuration determines how the monster behaves in combat.

```json
PUT /api/admin/builder/monsters/{key}/ai
{
  "ai_type": "aggressive",
  "aggro_range": 5,
  "flee_hp_percent": 20,
  "patrol": false,
  "ability_use_chance": 0.3,
  "target_priority": "lowest_hp"
}
```

`ai_type` values: `passive`, `neutral`, `aggressive`, `boss`.

AI config is stored as a content version draft. It is applied on next publish.

---

## Skill Assignment

Monsters can use skills from the skill library.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/monsters/{key}/skills` | List assigned skills |
| POST | `/api/admin/builder/monsters/{key}/skills` | Assign skill |
| DELETE | `/api/admin/builder/monsters/{key}/skills/{skill_key}` | Remove skill |

### Assign Skill

```json
POST /api/admin/builder/monsters/{key}/skills
{
  "skill_key": "ground_slam",
  "use_chance": 0.25,
  "cooldown_override": 8
}
```

`use_chance` (0–1) controls how often the monster uses this skill per combat tick.

---

## Loot Table

The loot table defines what the monster drops on death.

```json
PUT /api/admin/builder/monsters/{key}/loot
{
  "loot_table": {
    "drops": [
      { "template_key": "troll_hide",  "chance": 0.6, "quantity_min": 1, "quantity_max": 3 },
      { "template_key": "forest_gem",  "chance": 0.05 },
      { "template_key": "gold_nugget", "chance": 0.4, "quantity_min": 5, "quantity_max": 20 }
    ],
    "guaranteed": ["troll_tooth"]
  }
}
```

`guaranteed` items always drop regardless of chance rolls.

---

## Difficulty Scaling

Apply a uniform multiplier to HP, damage, and XP reward. Useful for creating variant monsters quickly.

```json
PUT /api/admin/builder/monsters/{key}/difficulty
{ "multiplier": 1.5 }
```

A `multiplier` of `1.5` increases HP, damage, and XP by 50%. Minimum: `0.1`. Maximum: `10.0`.

---

## Boss Configuration

Bosses require additional configuration beyond standard monsters.

```json
PUT /api/admin/builder/monsters/{key}/boss
{
  "is_boss": true,
  "phase_count": 2,
  "phase_configs": [
    { "phase": 1, "hp_threshold": 1.0, "abilities": ["ground_slam"] },
    { "phase": 2, "hp_threshold": 0.5, "abilities": ["ground_slam", "berserker_rage"], "speed_bonus": 1.3 }
  ],
  "respawn_hours": 12,
  "announce_on_spawn": true,
  "world_announce_message": "The Elder Forest Troll has awakened!"
}
```

Boss config is stored as a content version draft and applied on publish.

---

## Version History

Every publish creates a version snapshot. To view previous configurations:

```
GET /api/admin/content/monster/{key}/history
```

See [content_versioning.md](content_versioning.md).
