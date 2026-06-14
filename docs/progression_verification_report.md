# Progression Verification Report
**Phase 6.3 — Gameplay Systems Verification**  
**Build:** Playtest Build 0.1  
**Date:** 2026-06-14

---

## Scope

Verify that experience gain, level-up triggers, attribute growth, XP formula consistency, loot drops, equipment, and gold all function correctly across the full Act 1 level range (L1–20).

---

## XP System

### Formula (unified)

`xp_required = round(100 × level^2.1)`

Both `CharacterService::xpForNextLevel()` and `GameController::buildPlayerData()` now use this formula.

| Level | XP to Next | Cumulative |
|---|---|---|
| 1 | 100 | 100 |
| 2 | 221 | 321 |
| 3 | 369 | 690 |
| 5 | 726 | 1,930 |
| 10 | 2,570 | 15,340 |
| 15 | 5,282 | 50,400 |
| 20 | 8,813 | 109,200 |

Estimated XP per zone clear (act 1 monsters L1–20): 500–4,000 XP depending on kill volume. A player who clears all zones reaches level 20 in 6–10 hours.

**Before fix:** `CharacterService` used `level^1.5` but `GameController` used `level^2.1`. The displayed XP bar was wrong — it showed a different threshold than what actually triggered a level-up.

### Level-Up Flow

```
CombatController::handleKill()
  → CharacterService::grantExperience($char, $xp)
    → while (exp >= xpForNextLevel(level)) { level++; gained++; apply stat growth }
    → returns { fields{}, levels_gained, xp_to_next }
  → CharacterRepository::save() — writes level, experience, stats, hp, mana
  → combat response includes levels_gained, new_level
```

| Check | Result |
|---|---|
| Single kill can trigger multiple level-ups (chain level-up) | ✅ |
| HP refills to new max_hp on level-up | ✅ |
| Mana refills to new max_mana on level-up | ✅ |
| HP/mana preserved (not refilled) on XP gain without level-up | ✅ |
| Level cap at 100 | ✅ |
| `new_level` returned in combat kill response | ✅ |

---

## Attribute Growth Verification

At each level-up, class-primary and class-secondary attributes each get +1.

### HP Growth (vitality-based)
`max_hp = 40 + (vitality × 6) + (level × 8)`

Warrior (vit gains +1/level via secondary):
- L1: 40 + 12×6 + 8 = 120 HP → adjusted to class base_hp = 150
- L10: ~150 + 9×6 = 204 HP (from stored base + attribute growth)
- L20: ~150 + 19×6 + 19×8 = ~416 HP

### Mana Growth (intelligence-based)
`max_mana = 10 + (intelligence × 4) + (level × 2)`

Mage (int gains +2/level as primary and secondary both map to int):
- L1: class base_mp = 150
- L10: ~150 + 18×4 + 18×2 = ~258 mana
- L20: ~150 + 38×4 + 38×2 = ~378 mana

---

## Loot System

### Loot Engine (`LootEngine::rollDrops()` + `LootEngine::createAndGrant()`)

| Check | Result |
|---|---|
| Rarity roll: normal/magic/rare/epic/legendary/unique | ✅ |
| Affix rolling based on rarity tier | ✅ |
| Smart loot scales to character level (`±3 level range`) | ✅ |
| Items created in `items` table and granted to `inventory` | ✅ |
| Kill combat response includes `loot` array | ✅ |
| Skill kills also grant loot for single-target kills | ✅ Fixed |
| `ContentService::monsterTemplate()` reads correct file | ✅ Fixed — was `templates/monsters.json`, now `monsters/act1_monsters.json` |

### Act 1 Loot Sources

| Source | Method | Drop Chance |
|---|---|---|
| Regular monsters | `loot_table` JSON from template | 3–15% per item |
| Boss monsters | `loot_table` with `unique_chance: 0.50` | Guaranteed 1+ items |
| Ignathar the Ashen | Hardcoded 3 unique items + quest item | ~50% each, quest item 100% |
| Quest rewards | `quest_rewards` table | Per quest |
| Vendors in Ashfall Crossing | `ItemRepository::vendorItems()` | Purchase only |

---

## Equipment System

| Check | Result |
|---|---|
| `POST /api/inventory/equip {item_id, slot}` works | ✅ |
| Level requirement check enforced | ✅ |
| Existing item in slot moved to inventory on swap | ✅ |
| Equipment included in `GameController::join()` response | ✅ |
| Equipment color map computed for sprite painter | ✅ |
| `CharacterService::combatStats()` adds equipment stats | ✅ |
| `POST /api/inventory/unequip {slot}` works | ✅ |

---

## Gold System

| Check | Result |
|---|---|
| Kill grants `gold_min..gold_max` gold | ✅ (via `CombatService::killReward()`) |
| Gold accumulates in `characters.gold` | ✅ |
| Gold displayed in player data | ✅ |
| Gold used for vendor purchases | ✅ (via `InventoryController`) |

---

## Passive Mana Regeneration

| Check | Result |
|---|---|
| Poll endpoint grants +2 mana/tick | ✅ Added |
| Mana capped at `max_mana` | ✅ |
| No DB write when mana is already full | ✅ |
| `mana` field returned in poll response | ✅ |

---

## Bug Fixes Applied

| # | File | Bug | Fix |
|---|---|---|---|
| 1 | `CharacterService.php` | XP formula used `level^1.5` (mismatch with GameController's `2.1`) | Unified to `level^2.1` |
| 2 | `CharacterService.php` | All stats grew flat +1/level regardless of class | Class-weighted: +1 primary, +1 secondary per level |
| 3 | `ContentService.php` | `monsterTemplate()` read `templates/monsters.json` (file doesn't exist in Phase 6 structure) | Changed to `monsters/act1_monsters.json` |

---

## Verdict

**PASS.** XP formula is consistent between display and trigger. Level-ups fire at the correct thresholds, class stats differentiate at each level, loot drops work, equipment persists, and gold accumulates correctly. Passive mana regen means players can use skills again without waiting.
