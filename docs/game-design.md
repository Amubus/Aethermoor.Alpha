# Aethermoor - Game Design Document

## Table of Contents
1. [Overview](#overview)
2. [Classes](#classes)
3. [Skills](#skills)
4. [Items](#items)
5. [Crafting](#crafting)
6. [Monsters](#monsters)
7. [Zones](#zones)
8. [Story](#story)
9. [Progression](#progression)
10. [Economy](#economy)
11. [Social Features](#social-features)
12. [Gathering](#gathering)
13. [Proficiency](#proficiency)
14. [Minions](#minions)
15. [Pets](#pets)
16. [Housing](#housing)
17. [Challenges](#challenges)

---

## Overview

Aethermoor is a browser-based roguelike RPG featuring 8 unique classes, deep skill customization, a rich world with 12 zones, and a compelling 4-act story. The game combines action RPG combat with roguelike progression, crafting, and social features.

---

## Classes

Aethermoor features 8 distinct classes, each with unique exclusive skills and playstyles:

| Class | Primary Stat | Playstyle | Exclusive Skill |
|-------|-------------|-----------|----------------|
| **Warrior** | Strength | Melee DPS/Tank | Berserker Rage |
| **Ranger** | Dexterity | Ranged DPS | Nature's Wrath |
| **Mage** | Intelligence | Spell DPS | Arcane Surge |
| **Necromancer** | Intelligence | Minion Army | Army of the Dead |
| **Rogue** | Dexterity | Stealth/Burst | Shadow Step |
| **Paladin** | Str/Int Hybrid | Support/Tank | Divine Judgment |
| **Druid** | All Stats Hybrid | Shapeshifter | Shapeshift |
| **Engineer** | Dex/Int Hybrid | Turret/Trap | Turret Deployment |

### Core Stats
- **Strength**: Increases melee damage, life, and armor requirements
- **Dexterity**: Increases attack speed, evasion, and accuracy
- **Intelligence**: Increases spell damage, mana, and energy shield

---

## Skills

### Skill Gem System
Skills are obtained as gems that can be socketed into equipment. Each gem has:
- Level (1-20, increases with use)
- Required attributes (Str/Dex/Int)
- Mana cost, cooldown, cast time
- Damage effectiveness
- Tags (for support gem compatibility)

### Gem Types
1. **Active Skills**: Attack, Spell, Movement, Aura, Curse, Minion
2. **Support Gems**: Modify linked active skills (damage, speed, area, etc.)
3. **Vaal Skills**: Powerful versions with soul cost mechanic
4. **Exclusive Skills**: Class-specific, only usable by that class

### Support Gem Linking
Items have sockets that can be linked. Linked support gems modify the active skill in the same link group. Max links: 6 (on endgame items).

---

## Items

### Item Classes
- **Weapons**: Swords, Axes, Staves, Wands, Bows, Daggers, Maces
- **Armor**: Body, Head, Gloves, Boots, Shields
- **Jewels**: Ruby, Sapphire, Emerald, Topaz, Voidstone
- **Flasks**: Health, Mana, Utility
- **Currency**: Gold, Chaos Orb, Exalted Orb, Divine Orb, etc.
- **Essences**: Guaranteed modifier crafting materials

### Rarity Tiers
1. **Normal**: Base item with no modifiers
2. **Magic**: 1-2 random modifiers (blue)
3. **Rare**: 3-6 random modifiers (yellow)
4. **Unique**: Fixed modifiers with special effects (orange)

### Currency System
| Currency | Function |
|----------|----------|
| Chaos Orb | Reforge all modifiers |
| Exalted Orb | Add a random modifier |
| Divine Orb | Reroll modifier values |
| Alteration Orb | Reforge magic item |
| Alchemy Orb | Upgrade normal to rare |
| Scouring Orb | Return to normal |
| Gemcutter's Prism | Improve gem quality |
| Blessed Orb | Reroll implicit modifiers |
| Orb of Regret | Passive skill refund |

### Corruption
Items can be corrupted using a special currency. Corrupted items cannot be modified further but gain powerful bonuses. Corruption is permanent.

---

## Crafting

### Proficiency-Based Crafting
- **Alchemy**: Potions and elixirs
- **Blacksmithing**: Weapons and armor
- **Leatherworking**: Light armor and accessories
- **Enchanting**: Magical enhancements
- **Cooking**: Food buffs

### Crafting Process
1. Gather materials (plants, minerals, monster drops)
2. Learn recipes through proficiency training
3. Combine ingredients at crafting stations
4. Higher proficiency = better results and access to advanced recipes

### Recipes
See `/world_data/templates/recipes.json` for all recipe definitions. Categories include:
- Healing potions
- Mana potions
- Utility potions (speed, resistance, invisibility)
- Special potions (berserker, wisdom, giant, swiftness)
- Food (grilled meat, fish stew, spiced roast, grand feast)
- Crafting materials (ingots, leather strips, crystals)

---

## Monsters

### Monster Types
- **Normal**: Base stats, standard behavior
- **Magic**: 1-2 modifiers, 2x health, named
- **Rare**: 3-6 modifiers, 4x health, named, unique abilities
- **Unique**: Fixed modifiers, special mechanics, guaranteed drops

### Monster Themes (10 themes)
| Theme | Zone | Key Monsters |
|-------|------|-------------|
| Forest | Whispering Woods | Wolves, Spiders, Treants, Dryads |
| Swamp | Murkmire Fen | Slimes, Crocodiles, Hags, Hydra |
| Desert | Sunscorched Wastes | Scorpions, Bandits, Elementals, Wyrm |
| Mountain | Ironpeak Mountains | Golems, Harpies, Dwarves, Wyvern |
| Undead | Crypts of Sorrow | Skeletons, Ghosts, Zombies, Lich |
| Demonic | Abyssal Gates | Imps, Succubi, Hellhounds, Balrog |
| Ocean | Drowned Coast | Crabs, Sirens, Sharks, Leviathan |
| Arcane | Arcane Sanctum | Familiars, Golems, Wraiths, Archmage |
| Void | The Void | Walkers, Horrors, Echoes, Nihil |
| Labyrinth | Eternal Labyrinth | Minotaur, Sphinx, Gargoyle, Izaro, Shaper |

### AI Types
- `pack_hunter`: Groups up with allies
- `ambush`: Hides and strikes
- `caster`: Uses spells from range
- `guardian`: Defends a position
- `berserker`: Aggressive, high damage
- `boss`: Complex multi-phase behavior
- `aerial`: Flies, attacks from above
- `horde`: Spawns in large numbers

---

## Zones

### Zone Progression
```
Coastal Village (Lv 1-5)
    │
Whispering Woods (Lv 2-12)
    │
The Crossroads (Lv 10-50) ─ Hub
    ├── Murkmire Fen (Lv 10-18)
    ├── Sunscorched Wastes (Lv 15-24)
    ├── Ironpeak Mountains (Lv 15-28)
    ├── Crypts of Sorrow (Lv 22-32)
    ├── Abyssal Gates (Lv 28-40)
    ├── Drowned Coast (Lv 10-30)
    ├── Arcane Sanctum (Lv 20-35)
    ├── The Void (Lv 35-50)
    └── Eternal Labyrinth (Lv 38-50)
```

### Zone Features
- Environmental hazards (sandstorms, poison gas, rockfalls)
- Gathering nodes (plants, minerals)
- Monster spawn groups with weighted tables
- Zone-specific events
- NPCs with quests and vendors

---

## Story

### 4-Act Structure

**Act 1: The Forest Awakens** (Lv 1-12)
- Corruption spreads through Whispering Woods
- Meet the Rangers, discover the source
- Boss: Corrupted Treant

**Act 2: The Expanding Threat** (Lv 12-24)
- Corruption spreads to swamps and desert
- Uncover the conspiracy
- Boss: Sand Wyrm

**Act 3: Rising Darkness** (Lv 24-40)
- Undead rise, demons invade
- The Void King's plan revealed
- Boss: Balrog Lord

**Act 4: The Final Confrontation** (Lv 40-50)
- Navigate the Eternal Labyrinth
- Face the Void King
- Boss: Nihil the Unmaker

### Cutscenes
18 cutscenes with triggers, skip support, dialogue, and rewards. See `/world_data/story/cutscenes.json`.

### Codex
16 lore entries covering world history, zones, characters, and factions. See `/world_data/story/codex.json`.

---

## Progression

### Leveling
- Experience from kills, quests, and exploration
- Level cap: 50
- Each level grants stat points and skill points

### Passive Skill Tree
- Large web of interconnected nodes
- Grants stat bonuses, damage increases, defenses
- Orb of Regret allows respec

### Equipment Progression
- Level requirements on items
- Socket count increases with item level
- Max links increase with item level

---

## Economy

### Currency
- **Gold**: Standard currency from monsters and quests
- **Orbs**: Crafting currencies from monster drops
- **Trading**: Player-to-player item and gold trading

### Vendor System
- General vendors (basic supplies)
- Class vendors (class-specific gear)
- Area vendors (zone-specific)
- Faction vendors (reputation-locked)
- Specialty vendors (proficiency-locked)
- Hidden vendors (secret, rare items)

---

## Social Features

### Guilds
- Create or join guilds
- Guild chat, guild bank, guild perks
- Guild vs Guild events

### Parties
- Form parties of up to 4 players
- Shared experience (with proximity bonus)
- Shared loot rules (need/greed/free-for-all)

### Trading
- Direct player-to-player trading
- Trade chat channel
- Secure trade interface with confirmation

---

## Gathering

### Gathering Skills
- **Herbalism**: Collect plants
- **Mining**: Extract minerals

### Plants (20+ types)
Found across forest, swamp, desert, and mountain zones. Used for alchemy and cooking.

### Minerals (15+ types)
Found across mountain, desert, ocean, and special zones. Used for blacksmithing and enchanting.

### Respawn System
- Plants: 90-1800 seconds (based on rarity)
- Minerals: 120-1800 seconds (based on rarity and hardness)
- Zone-specific respawn configurations

---

## Proficiency

### Proficiency Types
| Type | Max Level | Unlocks |
|------|-----------|---------|
| Alchemy | 5 | Advanced potions and elixirs |
| Blacksmithing | 5 | Advanced weapons and armor |
| Leatherworking | 5 | Advanced light armor |
| Enchanting | 5 | Advanced magical enhancements |
| Cooking | 5 | Advanced food buffs |
| Herbalism | 5 | Rare plant gathering |
| Mining | 5 | Rare mineral extraction |

### Leveling Proficiency
- Gather resources in the field
- Craft items using recipes
- Higher proficiency = access to better recipes and materials

---

## Minions

### Minion Types
- **Skeletons**: Basic melee fighters
- **Spectral Wolves**: Fast attackers
- **Fire Golems**: Tanky with fire damage
- **Raging Spirits**: Ranged fire attackers

### Minion Mechanics
- Limited by active minion count
- Minion damage and life scale with gem level
- Support gems can enhance minions
- Necromancer exclusive: Army of the Dead

---

## Pets

### Pet System (Planned)
- Non-combat companions
- Cosmetic and minor utility benefits
- Obtained through faction reputation, events, and exploration
- Examples: Arcane pet (Exalted Arcane Order), Void pet (Exalted Void Walkers)

---

## Housing

### Housing System (Planned)
- Personal instanced housing
- Decorate with furniture and trophies
- Display collected items and achievements
- Crafting stations in home
- Visit other players' homes

---

## Challenges

### Endgame Content
- **The Endless Rift**: 100-floor dungeon with scaling difficulty
- **The Eternal Labyrinth**: Story dungeon with deadly traps
- **World Events**: Harvest, Beyond, Blood Moon, Delve, Legion, Blight
- **Bounties**: Unique monster hunts with special rewards

### Challenge Modes
- Hardcore: Permanent death
- Solo Self-Found: No trading
- Speed Run: Complete acts as fast as possible
