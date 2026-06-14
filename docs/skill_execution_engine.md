# Aethermoor — Skill Execution Engine (Phase 2 · System 2)

> **Status:** Implemented. `SkillService` is the server-authoritative, data-driven
> skill execution engine. No skills are hardcoded.

## Design principles

- **Data-driven:** all skill behaviour is defined in `skill_templates.data` JSON.
  Adding a new skill = adding a row to `skill_templates` (or a seeder entry in
  `world_data/templates/skills.json`). Zero PHP changes required.
- **Server-authoritative:** damage, mana cost, and cooldowns are enforced on the
  server. The client submits intents; the server resolves outcomes.
- **Seedable RNG:** passing a seed to `SkillService::use()` produces deterministic
  results for unit-testing parity vectors.

## Skill template data shape

```json
{
  "id": "skill_fireball",
  "name": "Fireball",
  "gem_type": "active",
  "gem_class": "spell",
  "mana_cost": 18,
  "cooldown": 3,
  "cast_time": 0.8,
  "damage_effectiveness": 120,
  "tags": ["spell","aoe","fire"],
  "level": 1,
  "max_level": 20,
  "buff_duration": 0
}
```

`tags` drive the effect type. The engine reads tags in priority order:

| Tag | Effect type | Description |
|---|---|---|
| `aoe` | AoE damage | Hits all monsters passed in `$targets` (up to 8), 70% effectiveness |
| `heal` | Self-heal | Restores 20% of max HP × effectiveness |
| `buff` | Buff | Applies a stat buff to the caster |
| `debuff` | Debuff | Applies a stat debuff descriptor to the target |
| `summon` | Summon pulse | Phase 2 placeholder: deals 50% damage pulse as arcane |
| `projectile` | Single-target ranged | Same resolution as attack |
| `spell` | Single-target spell | Same resolution as attack + element |
| `attack` | Melee/ranged | Default |

## Damage scaling

```
raw_damage = (weapon_damage + strength * 0.5) * skill_effectiveness * (0.9..1.1)
skill_effectiveness = (damage_effectiveness / 100) * (1 + (skill_level - 1) * 0.05)
```

Crit, armor, and elemental resist apply identically to `CombatService::resolveAttack()`.

## Mana

```
mana_cost = data.mana_cost + (skill_level - 1)   // scales slightly with level
```

Mana is deducted from `characters.mana` before effect application.

## Cooldowns

Cooldowns are stored in `character_skill_cooldowns (character_id, skill_key, ready_at)`.
`SkillRepository::cooldownReadyAt()` returns null (ready) or the ready datetime.

## API

```
POST /api/combat/skill
{
  "character_id": 1,
  "skill_key": "skill_fireball",
  "target_spawn_id": 42,       // optional for self-targeting skills
  "instance_id": 0             // 0 = world spawn, >0 = instance spawn
}
```

Response:
```json
{
  "ok": true,
  "data": {
    "skill_key": "skill_fireball",
    "skill_name": "Fireball",
    "mana_cost": 18,
    "mana_left": 32,
    "effect_type": "aoe",
    "cooldown": 3,
    "effects": [
      {"target_spawn_id": 42, "damage": 87, "crit": false, "monster_hp": 13, "killed": false}
    ]
  }
}
```

## Character skill management

| Endpoint | Purpose |
|---|---|
| `GET /api/characters/{id}/skills` | List known skills + cooldowns + hotbar |
| `POST /api/characters/{id}/skills/learn` | Learn a skill from a template |
| `GET /api/characters/{id}/hotbar` | Get hotbar layout (slots 0-9) |
| `PUT /api/characters/{id}/hotbar/{slot}` | Assign skill to hotbar slot |
| `DELETE /api/characters/{id}/hotbar/{slot}` | Clear hotbar slot |

## Buffs and debuffs

Active buffs are stored in `character_buffs`. Each buff has:
- `buff_key` — identifies the buff type
- `stacks` — current stack count (capped by `max_stacks`)
- `expires_at` — auto-expires; cleaned by the skill service on next load
- `stats` — JSON stat modifiers: `{"damage_pct": 20, "speed_pct": 10}`

Debuffs use the same table with `is_debuff = 1`. In Phase 2 MVP, debuff stat
modifications are returned in the skill response and the client applies them visually;
full server-side debuff application to combat calculations is Phase 3.
