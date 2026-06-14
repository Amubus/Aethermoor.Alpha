# Aethermoor Progression Design Bible

**Version:** 1.0 (Phase 6 canonical)

---

## 1. Design Philosophy

Progression in Aethermoor is a **power fantasy with friction**. The player should feel measurably stronger every 2–3 levels, but power must come from decisions — not just time invested. The goal is to create a system where a skilled player with a coherent build feels significantly more powerful than a player at the same level with scattered choices.

**Core principles:**
- Every level-up should feel meaningful
- Power should come from equipment AND skill choices equally
- The endgame is where build experimentation matters most, but foundations must be laid early
- No level should feel like "waiting" — every zone should have something new

---

## 2. Level Cap and Phase Coverage

| Phase | Level Range | Acts | Estimated Playtime |
|---|---|---|---|
| Phase 6 (Act 1) | 1–20 | Act 1 | 6–10 hours |
| Future Act 2 | 20–45 | Act 2 | 8–14 hours |
| Future Act 3 | 45–70 | Act 3 | 10–16 hours |
| Future Endgame | 70–100 | Endgame Maps | Infinite |

**Level cap: 100.** Levels 70–100 are endgame map levels with diminishing XP gains.

---

## 3. Experience Curve

The XP curve uses a **progressive cost model**: each level costs more XP than the last, but XP gains from enemies also scale with zone level, keeping pace across the normal game.

### XP required per level

```
XP(level) = 100 × (level ^ 2.1)
```

Approximate milestones:
| Level | XP to reach | Cumulative XP |
|---|---|---|
| 1 | 0 | 0 |
| 5 | 2,691 | 10,000 |
| 10 | 10,965 | 54,000 |
| 15 | 24,563 | 186,000 |
| 20 | 43,600 | 465,000 |
| 30 | 98,600 | 1,800,000 |
| 50 | 274,200 | 8,400,000 |
| 70 | 534,000 | 24,000,000 |
| 100 | 1,091,000 | 74,000,000 |

### Enemy XP scaling
```
enemy_xp = base_xp × (1 + 0.12 × (enemy_level - player_level))
```
- Enemy 5+ levels below player: XP penalty applied (-5% per level gap)
- Enemy 5+ levels above player: XP bonus applied (+5% per level gap, capped at +50%)

### Killing higher-level enemies
Act 1 enemies range from L1–20. A L1 player killing L5 enemies gets 25% bonus XP. This rewards brave exploration.

---

## 4. Power Curve

### Core stat scaling

Each level-up grants:
- **All classes:** +20 HP, +10 Mana, +2 base damage (before gear/skills)
- **Class-specific bonuses:** See class definitions (±5 HP/Mana variance per class)
- **Attribute points:** +2 points per level (player allocates to STR/DEX/INT)

### Attribute effects (per point)
| Attribute | HP | Mana | Physical Damage | Skill Damage | Armor | Evasion |
|---|---|---|---|---|---|---|
| STR (+1) | +4 | — | +0.5 | — | +2 | — |
| DEX (+1) | — | — | — | — | — | +3 |
| INT (+1) | — | +6 | — | +0.5% | — | — |

### Target character power by level

| Level | Expected Total HP | Expected Total DPS | Survivability |
|---|---|---|---|
| 1 | 150–200 | 15–25 | Fragile |
| 5 | 280–400 | 45–80 | Moderate |
| 10 | 500–750 | 100–180 | Solid |
| 15 | 800–1200 | 200–350 | Strong |
| 20 | 1200–2000 | 350–600 | Act 1 endgame ready |

---

## 5. Difficulty Curve

### Act 1 pacing

The difficulty should **ramp consistently** with occasional "breathing rooms" (towns, waypoints):

| Zone | Level | Difficulty Spike | Breathing Room |
|---|---|---|---|
| Ashfall Crossing | Hub | Tutorial | Full town services |
| Whispering Fields | 1–5 | Gentle | Mid-zone camp |
| Old Hollow Woods | 5–8 | First real threat | Warden post |
| Forgotten Barrows | 8–12 | Significant dungeon challenge | — |
| The Broken Road | 10–14 | Organized enemies | Roadside outpost |
| The Iron Quarry | 12–16 | Golem difficulty spike | Upper quarry camp |
| Sunken Marsh | 14–18 | Status effect introduction | Druid grove |
| Temple of Echoes | 16–19 | Puzzle + combat | — |
| The Crimson Pass | 17–20 | Elite soldiers | Warden outpost |
| Citadel of Ash | 18–20 | Boss gauntlet | Pre-boss waypoint |

### Death penalty
- **Death:** Lose 10% of current level's XP (never go below 0 XP for current level)
- **Hardcore mode:** Permanent death, separate ladder
- No durability damage on death (quality-of-life decision)

### Respawn mechanics
- Player respawns at last checkpoint (zone entrance or waypoint)
- Enemies in the zone respawn after a 10-minute timer

---

## 6. Monster Scaling

### Monster level = zone level (base)
- Common monsters: zone_level
- Elite monsters: zone_level + 2
- Rare monsters: zone_level + 3
- Bosses: zone_level + 5

### Monster stat scaling formula
```
hp      = base_hp × (1.18 ^ monster_level)
damage  = base_dmg × (1.15 ^ monster_level)
armor   = base_armor × (1.12 ^ monster_level)
```

### Monster modifiers (Elites and Rares)
Elites roll 1 modifier; Rares roll 2–4 modifiers from:
- Enraged (+30% damage, visual: red aura)
- Fortified (+40% HP)
- Volatile (explodes on death, 30% max HP area damage)
- Leeching (heals 5% of damage dealt)
- Pack Leader (nearby common monsters +15% stats)
- Hexed (applies random debuff on hit)
- Armored (+50% armor)
- Swift (+30% movement/attack speed)

---

## 7. Zone Scaling

### Waypoint density
- One waypoint per zone minimum (at zone entrance)
- Additional waypoints in zones longer than 5 minutes traversal time
- Waypoints unlock fast travel between discovered points

### Zone level ranges
Zones have a level **range** not a fixed level. The range means:
- Enemies in early parts of zone = lower end of range
- Enemies near boss/exit = upper end of range
- This creates natural difficulty ramp within a single zone

---

## 8. Boss Scaling

### Boss categories
| Category | Level | HP Multiplier | Drops |
|---|---|---|---|
| Mini-boss | zone_level + 2 | ×8 | Rare item + materials |
| Zone boss | zone_level + 5 | ×20 | Guaranteed rare, chance at unique |
| Act boss | zone_max_level + 5 | ×50 | Guaranteed unique + act completion reward |

### Boss phases
- All zone bosses have 2 phases (phase 2 triggers at 50% HP)
- Act boss has 3 phases (phase 2 at 60%, phase 3 at 30%)
- Phase transitions: new attack patterns, visual change, temporary invulnerability (2 seconds)

### Boss telegraphing
- All boss attacks have a **0.5–1.5 second wind-up animation**
- Area attacks are shown as **ground indicators** (red zones)
- Players can avoid all fatal attacks with proper movement — bosses should not feel cheap

---

## 9. Skill Progression

### Skill acquisition
- Level 1: Two starter skills (one active, one passive) based on class
- Every 2 levels: +1 Skill Point (can be spent on skill tree)
- Every 4 levels: +1 Active Skill Slot (max 6 active skills)
- Skill Gems can be socketed into equipment to augment skills

### Skill tree structure
Three branches per class matching the three Aether aspects:
1. **Embermoor branch** — damage, brute force
2. **Frostweave branch** — speed, control, precision
3. **Veilsong branch** — sustain, utility, debuffs

Keystones (major nodes with significant tradeoffs) appear at the end of each branch. Players are expected to reach 2–3 keystones by level 20 if focusing a build.

### L1-20 skill unlock milestones
| Level | Unlock |
|---|---|
| 1 | 2 starter skills |
| 3 | First skill tree node access |
| 6 | First Support Gem slot |
| 10 | Ascendancy path selection (choose 1 of 3) |
| 12 | First Aura slot |
| 16 | Second Aura slot |
| 20 | Act 1 completion — first Ascendancy point (2 ascendancy nodes) |

---

## 10. Equipment Progression Targets

### Item level and zone
Item level = zone enemy level. Better zones drop better item bases.

### L1-20 gear breakpoints
| Levels | Expected Gear Quality | Source |
|---|---|---|
| 1–5 | Normal/Magic weapons and armor | Monster drops, vendors |
| 5–10 | Mostly Magic, first Rare items | Zone rewards, boss drops |
| 10–15 | Primarily Rare items | Dungeon drops, crafting |
| 15–20 | Rare items with good affixes, first Unique access | Boss drops, crafting |

### Slot coverage
By level 20, a player should have gear in all 10 slots:
Weapon, Off-hand, Helmet, Body Armor, Gloves, Boots, Belt, Amulet, Ring ×2

### Upgrade frequency target
Players should feel an **upgrade opportunity every 2–3 levels** in Act 1.

---

## 11. Party Scaling

### Party size: 1–6 players

### Scaling formulas
- Enemy HP per additional player: +70% per player beyond 1
- Enemy damage per additional player: +15% per player beyond 1
- XP: divided among party proportionally (max 2× any individual share)
- Loot: each player rolls their own loot independently (no sharing penalty)

### Party power
Party benefits are indirect — no stat bonuses for being in a party. The benefit is shared coverage of dangerous areas and support skill synergies.

---

## 12. Future Expansion Scaling

### Level gap between acts
- Act 2: L20–45. XP curve steepens. Item level ceiling rises sharply.
- Act 3: L45–70. Endgame systems begin (map device).
- Endgame: L70–100. Infinite vertical progression through maps, seasonal content.

### Expansion power budgets
New content must not exceed the following increases per act:
- HP: +200% per act (from Act 1 endgame)
- Damage: +150% per act
- This keeps builds relevant across act transitions without requiring full rebuilds

### Seasonal level resets
Each season starts a new character at L1. Seasonal exclusive modifiers added to XP zones to accelerate early progression (seasonal XP bonus: +25% L1-20).
