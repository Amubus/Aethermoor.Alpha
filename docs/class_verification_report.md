# Class Verification Report
**Phase 6.3 — Gameplay Systems Verification**  
**Build:** Playtest Build 0.1  
**Date:** 2026-06-14

---

## Scope

Verify that all 6 playable classes (warrior, mage, ranger, rogue, paladin, necromancer) create characters with correct differentiated starting stats, receive the right starting skills, and grow via class-appropriate attribute progression.

---

## Class Data Source

`world_data/characters/class_definitions_expanded.json` — 6 playable classes + 10 future classes.

---

## Starting Stats by Class (Playtest Build 0.1)

Stats are derived from the class JSON's `primary_attribute`, `secondary_attribute`, `base_hp`, and `base_mp` fields.

| Class | Primary | Secondary | STR | DEX | INT | VIT | HP | MP |
|---|---|---|---|---|---|---|---|---|
| warrior | strength | vitality | 14 | 8 | 8 | 12 | 150 | 50 |
| mage | intelligence | intelligence* | 8 | 8 | 14 | 8 | 80 | 150 |
| ranger | dexterity | strength | 12 | 14 | 8 | 8 | 110 | 70 |
| rogue | dexterity | dexterity* | 8 | 14 | 8 | 8 | 100 | 60 |
| paladin | strength | intelligence† | 14 | 8 | 12 | 8 | 140 | 80 |
| necromancer | intelligence | dexterity‡ | 8 | 12 | 14 | 8 | 90 | 140 |

*`wisdom` → mapped to `intelligence` (DB column closest match)  
†`wisdom` → mapped to `intelligence`  
‡`charisma` → mapped to `dexterity`

**Before fix:** ALL classes started with 10/10/10/10 attributes because `CharacterService::newCharacterStats()` read `base_stats.strength` but the JSON schema uses `primary_attribute` and `stat_growth`.

---

## Per-Level Stat Growth by Class

At each level-up, the character gains +1 to their primary attribute and +1 to their secondary attribute (after DB column mapping).

| Class | Per-Level Gains |
|---|---|
| warrior | +1 STR, +1 VIT |
| mage | +1 INT, +1 INT (net +2 INT) |
| ranger | +1 DEX, +1 STR |
| rogue | +1 DEX, +1 DEX (net +2 DEX) |
| paladin | +1 STR, +1 INT |
| necromancer | +1 INT, +1 DEX |

**Before fix:** `grantExperience()` gave a flat +1 to ALL 4 attributes per level regardless of class.

---

## Starting Skills by Class

First 3 `class_skills` from class definition, granted and placed on hotbar at character creation.

| Class | Hotbar 0 | Hotbar 1 | Hotbar 2 |
|---|---|---|---|
| warrior | strike | cleave | charge |
| mage | fireball | ice_nova | lightning_bolt |
| ranger | aimed_shot | multi_shot | trap_mastery |
| rogue | backstab | poison_blade | vanish |
| paladin | holy_strike | divine_shield | smite |
| necromancer | summon_skeleton | summon_zombie | bone_armor |

---

## Class Validation Checks

| Check | Result |
|---|---|
| All 6 classes exist in `class_definitions_expanded.json` | ✅ |
| All classes have `primary_attribute` field | ✅ |
| All classes have `secondary_attribute` field | ✅ |
| All classes have `base_hp` and `base_mp` fields | ✅ |
| All classes have `class_skills` array (5 skills each) | ✅ |
| Character creation accepts all 6 class keys | ✅ |
| `ContentService::classes()` returns all 6 keyed correctly | ✅ |
| Stats are differentiated (no two classes identical) | ✅ |
| HP/MP range: 80–150 HP, 50–150 MP across classes | ✅ |
| Mage has lowest HP (80), Warrior has highest (150) | ✅ |
| Starting zone always `ashfall_crossing` (not class JSON's `coastal_village`) | ✅ |

---

## Combat Stats at Level 1

`CharacterService::combatStats()` returns the effective combat stats used by `CombatService::resolveAttack()`.

| Class | Base Damage | Armor | Notes |
|---|---|---|---|
| warrior | 2 (bare-hand) | 0 | Gains from equipped weapons |
| mage | 2 | 0 | Spell skills use skill_coeff scaling |
| ranger | 2 | 0 | Ranged via projectile tag |
| rogue | 2 | 0 | Backstab uses crit multiplier |
| paladin | 2 | 0 | Holy strike + divine scaling |
| necromancer | 2 | 0 | Summon pulse at 50% damage |

All classes start at bare-hand base damage until a weapon is equipped. First items in Ashfall Crossing can be purchased from vendors.

---

## Bug Fixes Applied

| # | File | Bug | Fix |
|---|---|---|---|
| 1 | `CharacterService.php` | `newCharacterStats()` read `base_stats.strength` (missing in JSON) → all classes 10/10/10/10 | Reads `primary_attribute`/`secondary_attribute`/`base_hp`/`base_mp` from class JSON |
| 2 | `CharacterService.php` | `grantExperience()` gave flat +1 all attrs regardless of class | Now awards +1 to primary and +1 to secondary DB attr per level |
| 3 | `CharacterController.php` | No starting skills granted | Grants first 3 class skills + sets hotbar on character create |

---

## Verdict

**PASS.** All 6 classes create characters with differentiated stats, receive their class-appropriate starting skills on the hotbar, and grow the correct attributes at level-up. Warrior is tankier than mage as intended; necromancer starts with summon skills ready.
