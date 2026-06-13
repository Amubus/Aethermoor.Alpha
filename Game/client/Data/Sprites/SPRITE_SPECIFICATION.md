# The Fallen Empire - Sprite Specification Guide

## Overview

This document specifies all sprite requirements for The Fallen Empire ARPG. These are **procedural placeholder sprites** generated at runtime. This guide serves as both:
1. Documentation of current placeholder sprites
2. Specification for artists creating replacement sprites

## Current Sprite System

The game uses a **SpriteGenerator** class (`client/src/Rendering/Sprites/SpriteGenerator.cs`) that creates placeholder sprites procedurally. These are simple colored shapes suitable for testing but not for final production.

## Sprite Categories

### 1. Character Classes (4 sprites)
**Location in atlas:** Rows 1-2, x: 0-128

| Class | Dimensions | Primary Color | Description |
|-------|-----------|---------------|-------------|
| Warrior | 32x48 | Brown (#8B4513) | Heavy armored melee fighter |
| Mage | 32x48 | Purple (#4B0082) | Staff-wielding spellcaster |
| Ranger | 32x48 | Green (#228B22) | Bow and dagger expert |
| Cleric | 32x48 | Gold (#FFD700) | Holy magic healer |

**Required Animations (for each class):**
- idle (4 frames)
- walk (6 frames)
- attack (6 frames)
- death (4 frames)

### 2. Faction Minions (6 sprites)
**Location:** Small sprites area

| Faction | Sprite Name | Dimensions | Color |
|---------|-------------|------------|-------|
| Celestial Order | minion_celestial | 24x24 | Light Gold |
| Shadow Covenant | minion_shadow | 24x24 | Dark Purple |
| Verdant Circle | minion_verdant | 24x24 | Forest Green |
| Infernal Legion | minion_infernal | 24x24 | Fire Red |
| Frostborn | minion_frost | 24x24 | Ice Blue |
| Void Reachers | minion_void | 24x24 | Void Black |

### 3. Enemies (9 sprites)

| Enemy | Sprite Name | Dimensions | Level | Zone |
|-------|-------------|------------|-------|------|
| Cave Rat | enemy_cave_rat | 20x12 | 1 | Verdant Grove |
| Venom Spider | enemy_venom_spider | 28x20 | 2 | Verdant Grove |
| Dire Wolf | enemy_dire_wolf | 40x28 | 4 | Sunlit Plains |
| Forest Troll | enemy_forest_troll | 36x44 | 5 | Sunlit Plains |
| Bone Skeleton | enemy_bone_skeleton | 28x44 | 6 | Mystic Thicket |
| Lich | enemy_lich | 32x48 | 10 | Ancient Ruins |
| Frost Giant | enemy_frost_giant | 56x72 | 12 | Crystal Caverns |
| Fire Elemental | enemy_fire_elemental | 40x48 | 11 | Crystal Caverns |
| Ruins Boss | enemy_boss_ruins | 64x80 | 15 | Ancient Ruins (BOSS) |

### 4. NPCs (6 sprites)

| NPC Type | Sprite Name | Dimensions | Services |
|----------|-------------|------------|----------|
| Vendor | npc_vendor | 28x40 | Buy/Sell |
| Quest Giver | npc_quest | 28x40 | Quests |
| Smith | npc_smith | 32x44 | Repair/Upgrade |
| Enchanter | npc_enchanter | 28x44 | Enchant/Socket |
| Trainer | npc_trainer | 28x44 | Skills/Stats |
| Guard | npc_guard | 32x48 | None (ambient) |

### 5. Items (16 sprites)

**Weapons:**
| Item | Sprite Name | Dimensions | Slot |
|------|-------------|------------|------|
| Sword | item_sword | 8x24 | Weapon |
| Axe | item_axe | 12x24 | Weapon |
| Staff | item_staff | 8x28 | Weapon |
| Dagger | item_dagger | 6x18 | Weapon |
| Bow | item_bow | 20x24 | Weapon |

**Armor:**
| Item | Sprite Name | Dimensions | Slot |
|------|-------------|------------|------|
| Shield | item_shield | 20x24 | OffHand |
| Helm | item_helm | 20x20 | Helm |
| Chest | item_chest | 24x28 | Chest |

**Accessories:**
| Item | Sprite Name | Dimensions | Slot |
|------|-------------|------------|------|
| Ring | item_ring | 12x12 | Ring |
| Amulet | item_amulet | 16x20 | Neck |

**Consumables:**
| Item | Sprite Name | Dimensions | Effect |
|------|-------------|------------|--------|
| Health Potion | item_potion_health | 12x16 | Heal |
| Mana Potion | item_potion_mana | 12x16 | Restore Mana |

**Gems:**
| Gem | Sprite Name | Dimensions | Socket Color |
|-----|-------------|------------|--------------|
| Red Gem | item_gem_red | 10x10 | Red |
| Blue Gem | item_gem_blue | 10x10 | Blue |
| Green Gem | item_gem_green | 10x10 | Green |

### 6. Tiles (7 sprites)

| Tile | Sprite Name | Dimensions | Walkable |
|------|-------------|------------|----------|
| Grass | tile_grass | 32x32 | Yes |
| Stone | tile_stone | 32x32 | Yes |
| Water | tile_water | 32x32 | No |
| Sand | tile_sand | 32x32 | Yes |
| Dirt | tile_dirt | 32x32 | Yes |
| Wood Floor | tile_wood_floor | 32x32 | Yes |
| Stone Wall | tile_wall_stone | 32x32 | No |

### 7. Effects (6 sprites)

| Effect | Sprite Name | Dimensions | Duration |
|--------|-------------|------------|----------|
| Heal | effect_heal | 16x24 | 1000ms |
| Fire | effect_fire | 20x28 | 500ms |
| Ice | effect_ice | 20x24 | 2000ms |
| Lightning | effect_lightning | 12x32 | 300ms |
| Poison | effect_poison | 16x16 | 3000ms |
| Hit | effect_hit | 16x16 | 200ms |

## Sprite Sheet Format

### Recommended Atlas Size
- **Primary Atlas:** 2048x2048 pixels
- **Format:** RGBA8888 (32-bit)
- **File Type:** PNG

### Naming Convention
```
fe_<category>_<name>_<animation>_<frame>.png
```

Examples:
- `fe_class_warrior_idle_01.png`
- `fe_enemy_dire_wolf_walk_03.png`
- `fe_item_sword.png`
- `fe_tile_grass.png`

### Color Guidelines

**By Item Quality:**
| Quality | Color | Hex |
|---------|-------|-----|
| Normal | Gray | #9d9d9d |
| Magic | Blue | #88f |
| Rare | Yellow | #ff3 |
| Unique | Orange | #f80 |

**By Damage Type:**
| Type | Color | Hex |
|------|-------|-----|
| Physical | Brown | #8B4513 |
| Fire | Red | #ff4444 |
| Cold | Blue | #44aaff |
| Lightning | Yellow | #ffff44 |
| Poison | Green | #44ff44 |
| Holy | Gold | #ffd700 |
| Chaos | Purple | #ff44ff |

## Animation Standards

### Walk Cycle (6 frames)
- Frame timing: 100ms per frame
- Movement: 4-6 pixels per frame
- Recommended loop

### Attack Animation (6 frames)
- Frame 1-2: Wind-up
- Frame 3-4: Strike
- Frame 5-6: Recovery

### Idle Animation (4 frames)
- Frame timing: 200ms per frame
- Subtle movement (breathing)

## Isometric Considerations

All sprites should be designed for **2.5D isometric view**:
- Sprites face the camera at a slight angle
- Shadow/silhouette should be visible
- Items should have clear silhouettes

### Recommended Sprite Heights
- Humanoids: 48-64 pixels tall
- Large enemies: 72-96 pixels tall
- Small enemies: 24-32 pixels tall
- Items: 8-32 pixels

## File Delivery

Artists should deliver sprites as:
1. Individual PNG files (32-bit RGBA)
2. With transparency preserved
3. Named according to convention above
4. In a ZIP archive organized by category

## Integration

To replace procedural sprites with artist sprites:

1. Place PNG files in `client/Content/Textures/`
2. Update `SpriteManager.cs` to load from files instead of generator
3. Or use `Content.Load<Texture2D>("Textures/sprite_name")`

## Placeholder Colors Reference

Current procedural sprites use these base colors:
- Classes: Brown (Warrior), Purple (Mage), Green (Ranger), Gold (Cleric)
- Factions: Match faction colors specified above
- Enemies: Natural colors matching creature type
- NPCs: Clothing color indicating profession
- Items: Color indicates type (weapon=steel, armor=leather/cloth, etc.)
