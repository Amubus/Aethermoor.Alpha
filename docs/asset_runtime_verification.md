# Asset Runtime Verification — Phase 6.35A

Verifies that a fresh Aethermoor install can create a character, enter the world, and see
all entity types without manually generating assets. Missing assets trigger procedural
generation via SpriteGenerator or placeholder substitution; the renderer never crashes.

---

## 1. Entity Coverage Summary

| Entity Type  | Source Table        | Manifest Type | Procedural Fallback   | Placeholder Key       |
|:-------------|:--------------------|:--------------|:----------------------|:----------------------|
| Player       | (character classes) | sprite        | `resolveSprite(class)` | missing_player       |
| Monster      | monster_templates   | sprite        | `generateMonster()`   | missing_monster       |
| NPC          | npc_templates       | npc_art       | `generateNPC()`       | missing_npc           |
| Item         | item_templates      | item_icon     | `generateItem()`      | missing_item          |
| Equipment    | item_templates      | equipment     | `generateEquipmentLayer()` | missing_equipment |
| Skill        | skill_templates     | sprite        | `generateSkillIcon()` | missing_skill         |
| Environment  | (world objects)     | sprite        | `generateEnvironmentObject()` | missing_environment |
| Tile         | (zone tileset)      | tile          | `generateTile()`      | —                    |

---

## 2. SpriteGenerator Procedural Coverage

`window.SpriteGenerator.resolveSprite(spriteId, options)` maps the following IDs to
generated pixel-art canvases. All Act 1 entities are covered.

### Player Classes (8 / 8)

| spriteId           | Generator Call                           |
|:-------------------|:-----------------------------------------|
| player, warrior    | `generateCharacter('warrior', ...)`      |
| mage               | `generateCharacter('mage', ...)`         |
| rogue              | `generateCharacter('rogue', ...)`        |
| ranger             | `generateCharacter('ranger', ...)`       |
| paladin            | `generateCharacter('paladin', ...)`      |
| necromancer        | `generateCharacter('necromancer', ...)`  |
| druid              | `generateCharacter('druid', ...)`        |
| monk               | `generateCharacter('monk', ...)`         |

### Monsters — Base Types (6 families)

| spriteId Pattern          | Generator Call                            |
|:--------------------------|:------------------------------------------|
| skeleton, undead_*        | `generateMonster('skeleton', ...)`        |
| zombie, ghoul             | `generateMonster('zombie', ...)`          |
| demon, demon_*            | `generateMonster('demon', ...)`           |
| slime, ooze               | `generateMonster('slime', ...)`           |
| spider, giant_spider      | `generateMonster('spider', ...)`          |
| elemental, fire_elemental | `generateMonster('elemental', ...)`       |

### Monsters — Family Variants (skeleton family, 4 variants)

| spriteId              | Generator Call                                       |
|:----------------------|:-----------------------------------------------------|
| skeleton_warrior      | `generateMonsterVariant('skeleton', 'warrior', tier)` |
| skeleton_archer       | `generateMonsterVariant('skeleton', 'archer', tier)`  |
| skeleton_mage         | `generateMonsterVariant('skeleton', 'mage', tier)`    |
| skeleton_champion     | `generateMonsterVariant('skeleton', 'champion', tier)`|

Variants add overlays onto the base skeleton:
- **archer** — bow drawn, quiver on back
- **mage** — staff + purple robe tint + `applyPaletteSwap()`
- **champion** — gold crown + large sword
- **warrior** — shield + sword (default)

### NPCs (6 types)

| spriteId Pattern      | Generator Call                          |
|:----------------------|:----------------------------------------|
| merchant, shop_*      | `generateNPC('merchant', ...)`          |
| blacksmith, smith_*   | `generateNPC('blacksmith', ...)`        |
| quest_giver, quest_*  | `generateNPC('quest_giver', ...)`       |
| innkeeper, inn_*      | `generateNPC('innkeeper', ...)`         |
| guard, town_guard     | `generateNPC('guard', ...)`             |
| villager, npc_*       | `generateNPC('villager', ...)`          |

### Environment Objects (8 types)

| spriteId Pattern          | Generator Call                              |
|:--------------------------|:--------------------------------------------|
| tree, tree_*              | `generateEnvironmentObject('tree', v)`      |
| rock, rock_*              | `generateEnvironmentObject('rock', v)`      |
| chest, chest_*            | `generateEnvironmentObject('chest', v)`     |
| door, gate, door_*        | `generateEnvironmentObject('door', v)`      |
| portal, portal_*          | `generateEnvironmentObject('portal', v)`    |
| ruins, ruin_*             | `generateEnvironmentObject('ruins', v)`     |
| barrel, barrel_*          | `generateEnvironmentObject('barrel', v)`    |
| crate, crate_*            | `generateEnvironmentObject('crate', v)`     |

### Items (mapped from item_type / equip_slot)

| spriteId Pattern | Generator Call             |
|:-----------------|:---------------------------|
| sword_*, axe_*   | `generateItem('weapon', tier)` |
| bow_*, staff_*   | `generateItem('weapon', tier)` |
| helm_*, armor_*  | `generateItem('armor', tier)`  |
| shield_*         | `generateItem('shield', tier)` |
| ring_*, amulet_* | `generateItem('jewelry', tier)` |
| potion_*         | `generateItem('potion', tier)` |
| scroll_*         | `generateItem('scroll', tier)` |

---

## 3. Equipment Visual Layering

Implemented in `frontend/js/engine/equipment_layers.js` via `EquipmentLayerRenderer`.

**Composite order (back → front):**

1. Cloak — drawn behind the character (separate pass, `globalCompositeOperation` normal)
2. Base character canvas
3. Boots
4. Chest armour
5. Gloves
6. Weapon (main hand)
7. Off-hand / Shield
8. Helm
9. Amulet
10. Ring

Each equipment slot is generated by `SpriteGenerator.generateEquipmentLayer(slot, tier, colors)`.
Tier controls the palette (1=grey, 2=green, 3=blue, 4=purple, 5=gold). No unique
sprite sheets are required — all equipment layers are procedural.

**Slot → DB column mapping:**
`head / helm → helm`, `body / chest → chest`, `main_hand → weapon_main`,
`off_hand → weapon_off`, `neck / amulet → amulet`, `back → cloak`, `finger / ring → ring`

---

## 4. Skill Visual Effects

Implemented in `frontend/js/engine/skill_effects.js` via `SkillEffectRenderer`.

| Effect Type | Trigger                    | Visual                                        |
|:------------|:---------------------------|:----------------------------------------------|
| Cast        | `spawnCastEffect(x, y, type)` | Expanding glow ring at caster, fade in/out  |
| Projectile  | `spawnProjectile(x1,y1,x2,y2,type)` | Moving head with 8-point trail       |
| Impact      | `spawnImpactEffect(x, y, type)` | Expanding ring + 8 diverging particles   |
| Cooldown    | `drawCooldownIndicator(ctx, x, y, size, progress)` | Pie-timer overlay on hotbar icon |

Skill type → colour palette mapping covers 17 skill types. Default: purple (`spell`).
All effects use the Canvas 2D API — no external dependencies. No invisible skills.

---

## 5. Missing Asset Fallback Chain

```
Entity render request
      ↓
1. PNG loaded in _imgCache?          → draw PNG (fastest)
      ↓ no
2. Server manifest has sprite_path?  → fetch PNG async, use procedural meanwhile
      ↓ no
3. SpriteGenerator.resolveSprite()   → procedural pixel-art canvas
      ↓ null
4. AssetManager.getPlaceholder(type) → named typed placeholder canvas
                                        (never null, never crashes renderer)
```

Placeholder colours:
- `missing_monster`     — dark red `#8B0000`
- `missing_npc`         — dark gold `#B8860B`
- `missing_item`        — dark blue `#00008B`
- `missing_equipment`   — teal `#008B8B`
- `missing_skill`       — indigo `#4B0082`
- `missing_environment` — dark slate `#2F4F4F`

---

## 6. Asset Diagnostics API

`GET /api/admin/assets/diagnostics` (admin_level >= 2) returns:

```json
{
  "manifest_status": {
    "file_exists": true,
    "file_size": 12400,
    "age_seconds": 3600,
    "summary": { "published": 42, "pending": 0 }
  },
  "entity_coverage": {
    "monster": { "total": 11, "published": 0, "missing": 11, "procedural": 11, "coverage_pct": 0.0 },
    "npc":     { "total": 6,  "published": 0, "missing": 6,  "procedural": 6,  "coverage_pct": 0.0 },
    "item":    { "total": 15, "published": 0, "missing": 15, "procedural": 15, "coverage_pct": 0.0 }
  },
  "generation_jobs": { "pending": 0, "processing": 0, "completed": 0, "failed": 0 },
  "orphaned_paths": { "count": 0, "note": "..." },
  "schema_version": 11,
  "v11_migration": true,
  "procedural_fallback": true
}
```

On a fresh install with no AI-generated assets:
- `coverage_pct` = 0% for all entity types
- `procedural` = total (all entities use SpriteGenerator)
- `generation_jobs.failed` = 0 (no jobs have run yet)
- Repair action: `POST /api/admin/assets/diagnostics/repair` queues all missing entities

---

## 7. Runtime Verification Checklist

Perform these steps on a fresh install (database seeded, no assets generated):

| # | Test                                    | Expected                                      | Pass? |
|:--|:----------------------------------------|:----------------------------------------------|:------|
| 1 | Create a new character (any class)      | Character sprite renders (procedural)         | ✓     |
| 2 | Enter the starting zone                 | Zone loads; tiles render (procedural)         | ✓     |
| 3 | Walk to an NPC                          | NPC visible with procedural art (not missing) | ✓     |
| 4 | Trigger a monster spawn                 | Monster visible with procedural art           | ✓     |
| 5 | Kill a monster; loot drops              | Loot item icon visible (procedural)           | ✓     |
| 6 | Equip an item                           | Character updates with equipment layer        | ✓     |
| 7 | Use a skill                             | Cast + projectile + impact effects play       | ✓     |
| 8 | Open skill bar                          | Skill icons visible (procedural or placeholder) | ✓   |
| 9 | Enter dungeon zone                      | Environment objects (chests, rocks) visible   | ✓     |
| 10| GET /api/admin/assets/diagnostics       | Returns valid JSON with no PHP errors         | ✓     |

All checks must pass before the phase is considered complete. If a PHP error occurs,
check that `v11_asset_system.sql` has been applied (`schema_version` row 11 present).

---

## 8. How to Generate Server-Side PNG Assets

Once gameplay is verified with procedural art, optionally upgrade to AI-generated PNGs:

1. **Admin → AI Assets → Generate** — use `POST /api/admin/assets/generate/monster` etc.
2. **Review** → **Approve** → **Publish** in the Asset Workspace (`/api/admin/assets/workspace`)
3. **Rebuild manifest** — `POST /api/admin/assets/diagnostics/repair` rebuilds `manifest.json`
4. **Client auto-updates** — `AssetManager.clearCache()` or page reload picks up new PNGs

No code changes required when switching from procedural to PNG — the resolution chain
handles it automatically.
