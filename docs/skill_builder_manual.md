# Skill Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The Skill Builder creates and manages combat and utility skills available to players and monsters. Skills are configured with effects, scaling rules, cooldowns, and resource costs.

All endpoints require `admin_level >= 2`.

---

## Skill Templates

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/skills` | List skills |
| GET | `/api/admin/builder/skills/{key}` | Get skill detail |
| POST | `/api/admin/builder/skills` | Create skill |
| PUT | `/api/admin/builder/skills/{key}` | Update skill |
| DELETE | `/api/admin/builder/skills/{key}` | Delete skill |
| POST | `/api/admin/builder/skills/{key}/publish` | Publish skill |

### Create Skill

```json
POST /api/admin/builder/skills
{
  "skill_key": "whirlwind_strike",
  "name": "Whirlwind Strike",
  "tags": ["attack", "aoe", "melee"],
  "element": "physical",
  "damage_effectiveness": 180,
  "mana_cost": 25,
  "cooldown_seconds": 6,
  "description": "Spin in place, striking all adjacent enemies.",
  "icon": "skill_whirlwind.png",
  "animation": "whirlwind",
  "metadata": { "radius": 2, "max_targets": 6 }
}
```

### Skill Tags

Tags classify the skill for the combat engine and AI targeting. Common values:

| Tag | Meaning |
|-----|---------|
| `attack` | Deals damage |
| `heal` | Restores HP |
| `buff` | Improves ally stats |
| `debuff` | Weakens enemy stats |
| `aoe` | Affects multiple targets |
| `melee` | Requires adjacency |
| `ranged` | Works at range |
| `dot` | Damage over time |
| `channelled` | Held for continuous effect |

### Elements

`physical`, `fire`, `ice`, `lightning`, `arcane`, `holy`, `shadow`, `none`

### Publish Skill

```json
POST /api/admin/builder/skills/{key}/publish
{}
```

Upserts into `skill_templates`. Published skills become available to players on next character data load.

---

## Effects

Effects refine what the skill does beyond base damage.

```json
PUT /api/admin/builder/skills/{key}/effects
{
  "tags": ["attack", "aoe", "melee"],
  "element": "physical",
  "damage_effectiveness": 180
}
```

`damage_effectiveness` is a percentage of base weapon damage (100 = 100%, 180 = 180%). Values above 100 make the skill hit harder than a basic attack.

---

## Scaling Rules

Scaling determines how skill power grows with character stats.

```json
PUT /api/admin/builder/skills/{key}/scaling
{
  "scaling": {
    "strength": 1.5,
    "dexterity": 0.5,
    "intelligence": 0.0,
    "level_multiplier": 0.02
  }
}
```

Each stat key is a coefficient. `level_multiplier` adds `level * coefficient` to the damage effectiveness. Scaling is stored as a content version draft.

---

## Cooldown

```json
PUT /api/admin/builder/skills/{key}/cooldown
{ "cooldown_seconds": 8 }
```

`cooldown_seconds` must be ≥ 0. A value of `0` means the skill has no cooldown (use sparingly).

---

## Mana Cost

```json
PUT /api/admin/builder/skills/{key}/mana-cost
{ "mana_cost": 35 }
```

`mana_cost` must be ≥ 0. A value of `0` means the skill is free to use (e.g. basic attacks).

---

## Version History

Every publish creates a version snapshot. History is accessible at:

```
GET /api/admin/content/skill/{key}/history
```

See [content_versioning.md](content_versioning.md).

---

## Assigning Skills to Monsters

Published skills can be assigned to monsters via the Monster Builder:

```json
POST /api/admin/builder/monsters/{monster_key}/skills
{
  "skill_key": "whirlwind_strike",
  "use_chance": 0.2
}
```

See [monster_builder_manual.md](monster_builder_manual.md) for details.
