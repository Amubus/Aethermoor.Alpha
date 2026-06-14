# Aethermoor Itemization Design Bible

**Version:** 1.0 (Phase 6 canonical)

---

## 1. Design Philosophy

Items in Aethermoor are **the primary expression of build identity**. The goal is a loot system where:
- Finding a great item feels genuinely exciting
- Crafting offers a real alternative to gambling on drops
- Every rarity tier has a purpose — Normal items are not trash
- Unique items define archetypes, not just power levels
- Set items reward dedicated farming

**Anti-patterns to avoid:**
- Gear treadmills where everything before endgame is disposable
- Legendary items that are strictly better than everything else
- Items with no interesting tradeoffs
- Drop rates so low that finding a tier feels impossible

---

## 2. Item Rarity Tiers

### Normal (White)
- No magical affixes
- Best possible **item base** (highest implicit stat on the base type)
- Purpose: crafting target (Normal → Magic/Rare via currency)
- Drop rate: 50% of all drops
- Visual: white item name

### Magic (Blue)
- 1 Prefix OR 1 Suffix (not both)
- Implicit stat from the base type retained
- Purpose: early-game power, identifying useful affixes
- Drop rate: 35% of all drops
- Visual: blue item name

### Rare (Yellow)
- 2–3 Prefixes AND 2–3 Suffixes (up to 6 total mods)
- Implicit stat retained
- Name: randomly generated from a list of two-word combinations (e.g., "Dusk Fang", "Iron Whisper")
- Purpose: the workhorse of endgame gearing — a perfect Rare beats most Uniques
- Drop rate: 12% of all drops
- Visual: yellow item name

### Epic (Purple) — NEW TIER
- 4–5 total mods but from an **elevated pool** (higher tier values)
- Cannot be crafted — drop only
- Named with an epithet ("Bloodfang Gauntlets of the Eternal")
- Purpose: feels like a find — better than Rare, not as build-defining as Unique
- Drop rate: 2.5% of all drops
- Visual: purple item name

### Unique (Orange)
- Fixed mods defined by the item's identity — same on every drop
- The mods are usually surprising/build-enabling rather than simply powerful
- Every Unique has a **lore blurb** (2–3 sentences)
- Purpose: build definition — Uniques create the archetypes players build around
- Drop rate: 0.4% of all drops; boss drops weighted
- Visual: orange item name

### Set Items (Green)
- Part of a defined set (2–6 pieces)
- Each piece has partial bonuses; wearing more pieces activates set bonuses
- Set bonuses are often wildly synergistic and define entire playstyles
- Drop rate: 0.1% per set piece (sets are the rarest drops)
- Visual: green item name

---

## 3. Item Slots and Base Types

### Weapon Slots
| Slot | Base Types (L1-20) | Primary Stat |
|---|---|---|
| One-Hand Sword | Rusty Short Sword, Iron Sword, Ashsteel Blade | Physical Damage |
| One-Hand Axe | Crude Hand Axe, Iron Hatchet, Warden's Axe | Physical Damage |
| One-Hand Mace | Old Club, Iron Mace, Granite Mace | Physical + Stun |
| Dagger | Bone Knife, Iron Dagger, Ashsteel Stiletto | Physical + Crit |
| Wand | Carved Wand, Copper Wand, Ash-Tip Wand | Spell Damage |
| One-Hand Claw | Iron Claw, Feral Claw | Physical + Leech |
| Two-Hand Sword | Broad Sword, Iron Greatsword | High Physical |
| Two-Hand Axe | Splitting Axe, Waraxe | High Physical + Bleed |
| Two-Hand Mace | Gnarled Staff, War Maul | High Physical + Stun |
| Bow | Short Bow, Long Bow, Recurve Bow | Projectile Physical |
| Staff | Oak Staff, Carved Staff, Scholar's Staff | Spell Damage + Both |

### Armor Slots
| Slot | Base Types (L1-20) | Primary Defense |
|---|---|---|
| Helmet | Leather Cap, Iron Helm, Ashforged Coif | Armor or ES or Evasion |
| Body Armor | Padded Vest, Ring Mail, Ashforged Breastplate | Armor or ES or Evasion |
| Gloves | Worn Gloves, Iron Gauntlets, Ashsteel Gloves | Armor or ES or Evasion |
| Boots | Rough Boots, Iron Sabatons, Ashforged Greaves | Armor or ES or Evasion |
| Belt | Leather Belt, Chain Belt, Ashsteel Belt | Flask charges/life |
| Shield | Cracked Plank, Iron Buckler, Tower Shield | Block + Defense |

### Jewelry Slots
| Slot | Base Types (L1-20) | Purpose |
|---|---|---|
| Amulet | Tarnished Amulet, Amber Pendant, Iron Talisman | Utility stats |
| Ring (×2) | Cracked Ring, Copper Ring, Iron Ring | Resistance, offense |

---

## 4. Affix System

### Prefix pool (selected; full list in item_system_expanded.json)
Prefixes typically modify **damage and offense:**
- Damage types (Physical, Fire, Cold, Lightning, Chaos, Holy)
- Attack/Cast speed
- Critical chance/multiplier
- Skill-specific damage

### Suffix pool (selected; full list in item_system_expanded.json)
Suffixes typically modify **defense and utility:**
- Resistances (Fire, Cold, Lightning, Chaos)
- HP/Mana (flat and %)
- Movement speed
- Flask recovery
- Attribute requirements

### Mod tiers
Each affix has 5 tiers. Tier 1 (weakest) drops at L1; Tier 5 (strongest) drops at L30+. In Act 1 (L1-20), players will see Tiers 1-3 naturally.

### Implicit stats
Every item base has an **implicit** — a stat fixed by the base type, present regardless of rarity:
- Iron Sword: +12% physical damage (implicit)
- Leather Cap: +15 armor (implicit)
- Copper Ring: +10 life (implicit)

---

## 5. Drop Rates

### Baseline (per enemy kill)
| Rarity | Common Monster | Elite Monster | Rare Monster | Boss |
|---|---|---|---|---|
| Any item drops | 12% | 35% | 60% | 100% |
| Normal (of those) | 50% | 35% | 20% | 10% |
| Magic (of those) | 35% | 40% | 40% | 30% |
| Rare (of those) | 12% | 22% | 35% | 40% |
| Epic (of those) | 2.5% | 2.5% | 4% | 15% |
| Unique (of those) | 0.4% | 0.5% | 1% | 5% |
| Set (of those) | 0.1% | 0.2% | 0.5% | 2% |

### Gold drops
- Common: 1–10 gold
- Elite: 5–30 gold
- Rare: 10–60 gold
- Boss: 50–300 gold

### Magic Find
The `magic_find_percent` stat increases the chance of Rare+ drops. Formula:
```
effective_rare_chance = base_chance × (1 + magic_find/100)
```
Cap: 400% Magic Find (diminishing returns above 200%).

---

## 6. Boss Drop Tables

### Zone bosses (per boss)
- 1 guaranteed Rare item (from boss-specific loot table)
- 15% chance: Unique item (from boss-specific unique pool)
- 1 crafting material pack (3–8 materials)
- 50–200 gold
- 100% chance: first-kill bonus (double drops on first kill only)

### Act boss — Ignathar the Ashen (Act 1)
- 2 guaranteed Rare items (from Act boss table)
- 50% chance: Unique item (Ignathar-specific)
- 1 guaranteed Epic item
- 1 Aether Core (special crafting material)
- Act completion: 500 gold + 1 skill respec token

### Ignathar unique drops
- **Ignathar's Ember Crown** (Helmet) — "Fire damage cannot be resisted. Other resistances increased by 40%."
- **The Ashen Tome** (Off-hand) — "Skills cost 50% more mana. Skills deal 80% more spell damage."
- **Voidheart** (Body Armor) — "10% of physical damage taken as Void damage. +500 maximum energy shield."

---

## 7. Crafting System (Act 1 Foundation)

### Currency items (crafting materials)
Act 1 introduces these currencies found as drops or in caches:

| Currency | Effect | Rarity |
|---|---|---|
| Scroll of Identification | Identifies an unidentified item | Common |
| Orb of Alteration | Re-rolls a Magic item's affixes | Common |
| Orb of Augmentation | Adds a missing affix to a Magic item | Common |
| Orb of Transmutation | Upgrades a Normal item to Magic | Common |
| Orb of Alchemy | Upgrades a Normal item to Rare | Uncommon |
| Orb of Chance | Upgrades a Normal item to random rarity (chance for Unique) | Uncommon |
| Chaos Orb | Re-rolls all affixes on a Rare item | Rare |
| Orb of Exaltation | Adds a new affix to a Rare item | Rare |
| Divine Orb | Re-rolls all affix values within their ranges | Very Rare |
| Shard of Aether | Core crafting material for advanced recipes | Act 1 boss drop |

### Crafting recipes (Act 1)
Available at the Iron Brotherhood workbench (Iron Quarry):
- 3× Normal weapon + Shard of Aether → Magic weapon (guaranteed damage prefix)
- 5× Magic armor pieces + Shard of Aether → Rare armor (guaranteed resistance suffix)
- Corrupted Aether Shard + any Normal item → Corrupted item (random + unpredictable mods, cannot be re-crafted)

### Corruption
Corrupting an item is permanent. Results:
- 30% chance: beneficial implicit added
- 30% chance: affix replaced with random mod
- 30% chance: item becomes a Unique variant (rare)
- 10% chance: item is bricked (all mods removed)

---

## 8. Act 1 Unique Items (20 planned)

A selection of memorable Act 1 Uniques:

| Name | Slot | Notable Mod | Source |
|---|---|---|---|
| Ashwarden's Grip | Gloves | "Enemies you kill explode for 15% of their maximum life as fire damage" | Forgotten Barrows boss |
| Whisper-Silk Cowl | Helmet | "+3 to all Veilsong skills. You can see enemies through walls at low life." | Old Hollow Woods rare |
| The Broken Promise | One-Hand Sword | "40% increased attack speed. You take 10% of damage dealt on each hit." | Broken Road boss |
| Golem-Crusher | Two-Hand Mace | "50% increased damage against constructs. Your attacks always stun constructs." | Iron Quarry boss |
| Marshwalker's Tread | Boots | "Cannot be slowed below 100% base movement speed. Immune to poison ground." | Sunken Marsh rare |
| Echo-Tome | Off-hand | "Your skills echo once for 40% damage after 0.5 seconds." | Temple of Echoes boss |
| Crimson Tide Sigil | Amulet | "+25 to all Attributes. 20% of life healed is stolen by the Void (cannot die from this)." | Crimson Pass boss |
| Ignathar's Ember Crown | Helmet | "Fire damage cannot be resisted. Other resistances increased by 40%." | Citadel of Ash boss |
| The Ashen Tome | Off-hand | "Skills cost 50% more mana. Skills deal 80% more spell damage." | Citadel of Ash boss |
| Voidheart | Body Armor | "10% of physical damage taken as Void damage. +500 max energy shield." | Citadel of Ash boss |

---

## 9. Set Items (Act 1 — 2 sets)

### The Barrowkeeper's Set (2 pieces)
Themed around undead resistance and bone magic.
- **Barrowkeeper's Mantle** (Body Armor): +80 armor, +20% cold resistance
- **Barrowkeeper's Shackles** (Gloves): +40 armor, "Your minions take 30% reduced damage"
- **Set bonus (2):** "Risen enemies have a 15% chance to join your side upon death"

### The Ashforged Survivor Set (4 pieces)
Themed around resilience and fire resistance.
- **Survivor's Helm**: +60 armor, +15% fire resistance
- **Survivor's Vest**: +120 armor, +15% fire resistance
- **Survivor's Bracers**: +40 armor, +10% fire resistance
- **Survivor's Boots**: +50 armor, +15 movement speed
- **Set bonus (2):** "+20% all resistances"
- **Set bonus (4):** "When you take a killing blow, survive with 1 HP (30 second cooldown)"

---

## 10. Future Itemization

### Endgame (L70-100)
- **Influenced Items**: items with a secondary influence (Crimson Tide-touched, Void-kissed) adding a pool of otherwise-unobtainable affixes
- **Fractured Items**: one affix is "fractured" and cannot be changed — useful for crafting around a perfect roll
- **Synthesized Items**: items combined from three sources, creating a hybrid base

### Seasonal Economy
- Seasonal currency (does not carry over between seasons)
- Seasonal exclusive set items
- All seasonal items migrate to Standard at season end

---

## 11. Anti-Inflation Controls

- Currency items cannot be traded (player-to-player) in the base game (trades are indirect — item-for-item via Trade Post, Season 2+)
- Drop rates are fixed — no pay-to-win randomization boost
- Divine Orbs cannot be stacked infinitely (vendor cap of 99 per stack)
- "Perfect" items (max rolls on all affixes) are statistically extremely rare but not impossible
