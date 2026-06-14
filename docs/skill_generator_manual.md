# Skill Generator Manual

## Endpoint

```
POST /api/admin/ai/generate/skill
Authorization: Bearer {token}   (admin_level >= 2)
```

## Input Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `class` | string | Yes | Character class (warrior, mage, ranger, rogue, etc.) |
| `theme` | string | Yes | Skill thematic identity (berserker rage, shadow step, etc.) |
| `level` | int | Yes | Minimum level to unlock the skill |
| `combat_style` | string | Yes | melee / ranged / magic / support |
| `damage_type` | string | No | physical / fire / ice / lightning / poison / holy / shadow |
| `provider_key` | string | No | Override AI provider |

## Generated Output Structure

```json
{
  "skill_key": "berserker_rage",
  "name": "Berserker Rage",
  "class_req": "warrior",
  "skill_type": "active",
  "description": "Channel raw fury to temporarily increase attack speed and damage, ignoring pain.",
  "mana_cost": 40,
  "cooldown_seconds": 30,
  "damage_type": "physical",
  "scaling": [
    {"level": 1, "damage_pct": 120, "duration_sec": 8,  "mana_cost": 40},
    {"level": 2, "damage_pct": 135, "duration_sec": 9,  "mana_cost": 38},
    {"level": 3, "damage_pct": 150, "duration_sec": 10, "mana_cost": 36},
    {"level": 4, "damage_pct": 170, "duration_sec": 12, "mana_cost": 32}
  ],
  "synergies": ["war_cry", "iron_skin"],
  "visual_prompt": "Warrior engulfed in red energy, muscles bulging, eyes glowing with primal fury.",
  "balance_notes": "High burst, long cooldown. Synergises with war cry. No CC immunity — add if PvP enabled."
}
```

The `visual_prompt` is consumed by Phase 5 asset generation to create skill icons and VFX references.

## Scaling Table

The AI is instructed to produce exactly 4 scaling levels. The table should show:
- Increasing `damage_pct` at each rank
- Decreasing or stable `mana_cost` at each rank (rewarding investment)
- Optionally increasing duration, radius, or charge count

The QC system checks that damage is non-decreasing across the scaling table and warns if it is flat.

## Quality Checks (Advisory)

- Active skill with `mana_cost = 0` AND `cooldown = 0` — balance warning (infinite spam risk)
- `scaling` empty — warning
- `damage_pct` not increasing in scaling table — info
- `synergies` references skills not yet in `skill_templates` — info

## Publish Effect

Published to `skill_templates`. The `skill_key` is the canonical identifier used in character builds, talent trees, and loot tables.

## Example

```bash
curl -X POST http://localhost:8000/api/admin/ai/generate/skill \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "class": "mage",
    "theme": "glacial nova",
    "level": 12,
    "combat_style": "magic",
    "damage_type": "ice",
    "provider_key": "null"
  }'
```
