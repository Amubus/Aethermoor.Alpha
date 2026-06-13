# Aethermoor - Modding Guide

## Overview

Aethermoor is designed to be easily moddable. All world content is stored in JSON files under `/world_data/`. This guide explains how to add new content to the game.

---

## Adding New Items

### Location
`/world_data/templates/items.json`

### Steps
1. Open `items.json`
2. Add a new object to the `items` array
3. Follow the item template schema

### Item Schema
```json
{
  "id": "unique_string_id",
  "name": "Display Name",
  "base_type": "sword|axe|staff|wand|bow|dagger|mace|body_armor|head_armor|gloves|boots|shield|jewel|flask|currency|essence",
  "item_class": "weapon|armor|jewel|flask|currency|essence",
  "implicit_mods": [{"stat": "stat_name", "value": number}],
  "required_level": 0,
  "required_str": 0,
  "required_dex": 0,
  "required_int": 0,
  "socket_count": 0,
  "max_links": 0,
  "is_unique": false,
  "unique_name": null,
  "unique_fixed_mods": [],
  "drop_theme": ["forest", "swamp"],
  "vendor_price": 0,
  "stack_size": 1,
  "is_tradeable": true,
  "is_corruptible": true,
  "sprite_id": "sprite_name",
  "description": "Item description text."
}
```

### Example: Adding a New Unique Sword
```json
{
  "id": "sword_flamebrand",
  "name": "Flamebrand",
  "base_type": "sword",
  "item_class": "weapon",
  "implicit_mods": [
    {"stat": "physical_damage_min", "value": 20},
    {"stat": "physical_damage_max", "value": 35},
    {"stat": "fire_damage", "value": 15}
  ],
  "required_level": 30,
  "required_str": 30,
  "required_dex": 15,
  "required_int": 0,
  "socket_count": 3,
  "max_links": 2,
  "is_unique": true,
  "unique_name": "Flamebrand",
  "unique_fixed_mods": [
    {"stat": "fire_resistance", "value": 15},
    {"stat": "ignite_chance", "value": 20},
    {"stat": "attack_speed_percent", "value": 10}
  ],
  "drop_theme": ["demonic", "mountain"],
  "vendor_price": 0,
  "stack_size": 1,
  "is_tradeable": true,
  "is_corruptible": true,
  "sprite_id": "sword_flame_01",
  "description": "A sword forged in dragonfire. It burns with eternal flame."
}
```

### Testing New Items
1. Restart the game server to reload JSON files
2. Use the admin panel to grant the item to a test character
3. Verify the item appears correctly in inventory
4. Test equipping, using, and trading the item
5. Check that modifiers apply correctly to character stats

---

## Adding New Monsters

### Location
- Templates: `/world_data/templates/monsters.json`
- Zone-specific: `/world_data/monsters/{zone}.json`

### Steps
1. Add monster template to `monsters.json` under the appropriate theme
2. Add spawn configuration to the zone's monster file

### Monster Template Schema
```json
{
  "id": "unique_monster_id",
  "name": "Monster Name",
  "theme": "forest|swamp|desert|mountain|undead|demonic|ocean|arcane|void|labyrinth",
  "monster_class": "beast|humanoid|elemental|undead|demon|void|ooze",
  "base_level": 10,
  "level_range_min": 8,
  "level_range_max": 14,
  "base_hp": 100,
  "base_damage": 12,
  "base_armor": 10,
  "base_evasion": 20,
  "base_accuracy": 85,
  "base_attack_speed": 1.0,
  "base_movement_speed": 80,
  "ai_type": "pack_hunter|ambush|caster|guardian|berserker|boss|aerial|horde|tactical|harasser|mimic|champion|territorial|wanderer",
  "aggro_range": 12,
  "deaggro_range": 20,
  "abilities": [{"name": "ability_name", "type": "damage_type", "cooldown": seconds}],
  "resistances": {"fire": 0, "cold": 0, "lightning": 0, "chaos": 0, "physical": 0},
  "drops": [{"item_id": "item_template_id", "chance": percent, "min": 1, "max": 1}],
  "unique_chance": 0.02,
  "rare_chance": 0.08,
  "magic_chance": 0.25,
  "sprite_id": "sprite_name",
  "size": "small|medium|large",
  "corpse_type": "beast|humanoid|undead|elemental|demon|void|ooze|plant",
  "is_raisable": true,
  "description": "Monster description."
}
```

### Zone Spawn Configuration
```json
{
  "group_id": "unique_group_id",
  "monsters": [
    {"monster_id": "monster_template_id", "weight": 40, "min_count": 2, "max_count": 4}
  ],
  "spawn_rate": 30,
  "max_groups": 8,
  "is_boss": false
}
```

### Testing New Monsters
1. Add the monster to a zone's spawn group
2. Enter the zone and verify the monster spawns
3. Test combat: damage, abilities, drops
4. Verify unique/rare/magic variants spawn at correct rates
5. Test minion raising if `is_raisable: true`

---

## Adding New Zones

### Location
`/world_data/zones/zone_definitions.json`

### Steps
1. Add zone definition to the zones array
2. Create zone-specific monster file in `/world_data/monsters/`
3. Add zone connections to existing zones

### Zone Schema
```json
{
  "id": "unique_zone_id",
  "name": "Zone Display Name",
  "type": "town|wilderness|dungeon|endgame",
  "level_range": {"min": 10, "max": 20},
  "theme": "forest|swamp|desert|mountain|undead|demonic|ocean|arcane|void|labyrinth|town|coastal",
  "connections": ["connected_zone_id_1", "connected_zone_id_2"],
  "is_safe_zone": false,
  "event_eligible": true,
  "description": "Zone description.",
  "weather": ["clear", "rain", "storm"],
  "music": "zone_music_track",
  "ambient_sounds": ["sound_1", "sound_2"]
}
```

### Also Update
- `/world_data/respawn/zone_configs.json` - Add respawn rates
- `/world_data/npcs/` - Add NPC file for the zone
- `/world_data/vendors/area_vendors.json` - Add zone vendor if needed

---

## Adding New Quests

### Location
- Main story: `/world_data/quests/main_story.json`
- Side quests: `/world_data/quests/side_quests.json`
- Quest chains: `/world_data/quests/chains.json`

### Quest Schema
```json
{
  "id": "quest_unique_id",
  "name": "Quest Display Name",
  "type": "main|side",
  "chain_id": "chain_id_or_null",
  "chain_part": 1,
  "chain_total": 3,
  "requirements": {
    "level": 10,
    "completed_quests": ["prerequisite_quest_id"]
  },
  "giver_npc_id": "npc_id_from_npcs_json",
  "objectives": [
    {"type": "kill|collect|explore|talk_to|deliver|escort", "target": "target_id", "count": 5, "description": "Objective text"}
  ],
  "guide": "Hint text shown to players.",
  "rewards": {
    "experience": 500,
    "gold": 100,
    "items": ["item_template_id"],
    "faction_reputation": [{"faction": "faction_id", "amount": 50}]
  },
  "next_quest_id": "next_quest_id_or_null",
  "description": "Quest description."
}
```

### Objective Types
| Type | Target | Description |
|------|--------|-------------|
| `kill` | monster_id | Kill N monsters |
| `collect` | item_id | Collect N items |
| `explore` | zone_id or location_id | Discover a location |
| `talk_to` | npc_id | Speak with an NPC |
| `deliver` | npc_id | Deliver items to NPC |
| `escort` | npc_id or entity_id | Escort an entity |

### Testing New Quests
1. Meet the level and prerequisite requirements
2. Talk to the quest giver NPC
3. Verify objectives appear correctly
4. Complete each objective and verify progress
5. Turn in the quest and verify rewards
6. Verify the next quest in chain becomes available

---

## Adding New NPCs

### Location
`/world_data/npcs/{zone}.json`

### NPC Schema
```json
{
  "id": "npc_unique_id",
  "name": "NPC Display Name",
  "type": "quest_giver|vendor|healer|banker|trainer|transport|special",
  "position": {"x": 50, "y": 30},
  "sprite_id": "sprite_name",
  "faction": "faction_id_or_none",
  "reputation_required": 0,
  "dialogue_id": "dialogue_key",
  "quests_offered": ["quest_id_1", "quest_id_2"],
  "sells": ["item_template_id"],
  "buys": ["item_template_id_or_all"],
  "restock_time": 3600,
  "description": "NPC description."
}
```

### Adding Dialogue
Add dialogue entries to `/world_data/dialogue/npc_dialogue.json`:
```json
{
  "npc_dialogue_key": {
    "greeting": {
      "default": "Hello, adventurer!",
      "reputation_high": "Welcome, valued friend!",
      "reputation_low": "What do you want?"
    },
    "farewell": {
      "default": "Safe travels!",
      "reputation_high": "May fortune favor you!",
      "reputation_low": "Don't waste my time."
    },
    "quest": {
      "quest_id": "Quest-specific dialogue text."
    }
  }
}
```

---

## Adding New Skills

### Location
`/world_data/templates/skills.json`

### Skill Schema
```json
{
  "id": "skill_unique_id",
  "name": "Skill Display Name",
  "gem_type": "active|support",
  "gem_class": "attack|spell|movement|aura|curse|minion|support",
  "level": 1,
  "max_level": 20,
  "required_level": 10,
  "required_str": 0,
  "required_dex": 0,
  "required_int": 20,
  "mana_cost": 20,
  "cooldown": 0,
  "cast_time": 0.5,
  "damage_effectiveness": 120,
  "description": "Skill description.",
  "is_vaal": false,
  "is_exclusive": false,
  "exclusive_class": null,
  "tags": ["spell", "fire", "aoe"]
}
```

### Tags for Support Gem Compatibility
Support gems specify which tags they can support. Active skills must have matching tags to be linkable.

---

## Adding New Recipes

### Location
`/world_data/templates/recipes.json`

### Recipe Schema
```json
{
  "id": "recipe_unique_id",
  "name": "Recipe Display Name",
  "category": "potion_healing|potion_mana|potion_utility|potion_special|food|crafting",
  "ingredients": [
    {"item": "material_id", "quantity": 2}
  ],
  "output_item": "item_template_id_or_null",
  "buff_effect": {"type": "stat_name", "value": number},
  "buff_duration": 60,
  "required_level": 10,
  "required_proficiency": {"type": "alchemy", "level": 2},
  "description": "Recipe description."
}
```

---

## Adding New Plants and Minerals

### Plants: `/world_data/gathering/plants.json`
```json
{
  "id": "plant_unique_id",
  "name": "Plant Name",
  "zone_theme": "forest|swamp|desert|mountain",
  "rarity": "common|uncommon|rare|legendary",
  "min_proficiency": 0,
  "respawn_time": 120,
  "yield_min": 1,
  "yield_max": 3,
  "sprite_id": "sprite_name",
  "uses": ["alchemy", "cooking"],
  "description": "Plant description."
}
```

### Minerals: `/world_data/gathering/minerals.json`
```json
{
  "id": "mineral_unique_id",
  "name": "Mineral Name",
  "zone_theme": "mountain|desert|ocean|arcane|demonic|undead|forest",
  "rarity": "common|uncommon|rare|legendary",
  "min_proficiency": 0,
  "respawn_time": 180,
  "yield_min": 2,
  "yield_max": 5,
  "hardness": 3,
  "sprite_id": "sprite_name",
  "uses": ["blacksmithing", "enchanting"],
  "description": "Mineral description."
}
```

---

## Adding New Events

### Location
`/world_data/events/event_definitions.json`

### Event Schema
```json
{
  "id": "event_unique_id",
  "name": "Event Display Name",
  "type": "seasonal|world",
  "description": "Event description.",
  "duration": 3600,
  "cooldown": 86400,
  "trigger": "time_based|random",
  "effects": [{"type": "effect_type", "multiplier": 2.0}],
  "zones": ["zone_id_1", "zone_id_2"],
  "rewards": {"special_items": ["item_id"], "currency": ["currency_id"]},
  "requirements": {"min_zone_level": 10}
}
```

---

## JSON Validation

### Before Deploying
1. Validate JSON syntax:
```bash
node -e "JSON.parse(require('fs').readFileSync('path/to/file.json', 'utf8')); console.log('Valid JSON');"
```

2. Check for duplicate IDs:
```bash
# Search for duplicate IDs across files
grep -r '"id":' world_data/ | sort | uniq -d
```

3. Verify cross-references:
- Quest `giver_npc_id` references valid NPC IDs
- Monster `drops[].item_id` references valid item IDs
- Recipe `ingredients[].item` references valid item IDs
- Zone `connections[]` references valid zone IDs

---

## Testing Procedure

### Local Testing
1. Make changes to JSON files
2. Restart the game server: `pm2 restart aethermoor-game`
3. Log in with a test character
4. Verify the new content works as expected
5. Check server logs for errors: `pm2 logs aethermoor-game`

### Staging Environment
1. Deploy changes to a staging server
2. Run through all affected content
3. Test edge cases (max level, min level, etc.)
4. Verify no performance regressions

### Production Deployment
1. Backup current JSON files
2. Deploy new JSON files
3. Restart game server
4. Monitor logs for errors
5. Verify content in-game
6. Keep backup for 24 hours in case rollback is needed

---

## Best Practices

1. **Always backup** before making changes
2. **Use descriptive IDs** (e.g., `sword_flamebrand` not `item_001`)
3. **Cross-reference carefully** - broken references cause errors
4. **Test thoroughly** before deploying to production
5. **Document changes** in a changelog
6. **Use version control** (git) for all JSON files
7. **Balance carefully** - new content should fit the existing power curve
8. **Follow naming conventions** - consistent naming makes maintenance easier
