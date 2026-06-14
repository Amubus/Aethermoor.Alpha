# Aethermoor Endgame Design Bible

**Version:** 1.0 (Phase 6 canonical)
**Status:** Designed, not yet implemented. Implementation begins in Phase 8+.

---

## 1. Design Philosophy

The endgame is where Aethermoor's true depth emerges. The 6–10 hour Act 1 experience is a tutorial for what the endgame asks of the player. Endgame systems must satisfy three player types:
- **Power seekers:** infinite vertical progression via the Map system
- **Collectors:** hundreds of unique items and set completions to hunt
- **Storytellers:** seasonal narrative content that reveals the deeper lore

The endgame unlocks at **Level 70**, after the final act. Acts 1–3 are the tutorial. The real game starts at the Map Device.

---

## 2. Map System

### Concept
The Map Device is an Aetherian relic found in Act 3. Players insert **Aether Maps** (dropped items) to generate instanced endgame zones — procedurally assembled from tile sets and enemy pools, with a guaranteed boss.

### Map tiers (T1–T16)
| Tier | Character Level | Monster Level | Notes |
|---|---|---|---|
| T1–T4 | 70–74 | 71–75 | Entry-level endgame |
| T5–T8 | 74–78 | 76–80 | Mid endgame |
| T9–T12 | 78–84 | 81–87 | High endgame |
| T13–T16 | 84–90 | 88–95 | Pinnacle maps |

### Map affixes
Maps can be Normal/Magic/Rare, adding modifiers that increase difficulty AND rewards:
- "Monster have 100% increased HP"
- "Players lose 10% HP per second (life flasks work)"
- "Enemies deal elemental damage of a random type"
- "Map has 3 additional bosses"

### Map progression
Higher tier maps drop from lower tier map boss kills. Players must "sustain" map pools by ensuring their boss kill rate keeps maps flowing.

---

## 3. Corruption System

### Zone Corruption
Any map can be **Corrupted** by using a Void Shard on it before inserting. Corrupted maps:
- Cannot be modified further (no currency application)
- Spawn Void-touched enemies (harder, better drops)
- Have a chance to become a "Voidfracture" map (special tier above T16)
- Boss drop table modified to include Void-specific uniques

### Item Corruption
As described in itemization bible — permanent, high-risk, high-reward.

### Zone Corruption (world events)
Three times per day, a random overworld zone becomes **Corrupted for 30 minutes**:
- Enemy packs gain Void modifiers
- Special Void Seeker enemies spawn
- Boss respawns with doubled loot table
- Party-tuned (rewards scale with party size)

---

## 4. Nightmare Dungeons

### Concept
Located at specific points in overworld zones, unlocked in Act 3. Nightmare Dungeons are tiered versions of the story dungeons (Forgotten Barrows, Iron Quarry, Temple of Echoes, etc.) — harder, faster, with time bonuses.

### Nightmare tiers
Each dungeon has tiers 1–10. Timer is the primary constraint:
- Kill all enemies in each room
- Bonus time for elite/boss kills
- If timer expires: dungeon fails (can restart)

### Rewards
- Tier 1–3: Rare items + materials
- Tier 4–6: Epic items + rare orbs
- Tier 7–10: Unique items + Aether Cores
- Personal bests logged (leaderboard system)

---

## 5. Boss Hunts

### Pinnacle Bosses
Special boss encounters unlocked by completing specific objectives:

| Boss | Unlock Requirement | Reward |
|---|---|---|
| Ignathar Reborn | Complete Act 1 story, then T8+ map × 5 | Unique weapon: The Ashen Throne |
| The Barrowmancer Supreme | Complete Forgotten Barrows T10 | Unique helm: Crown of Eternal Night |
| The Void Walker | Complete 10 Corruption events | Unique amulet: Eye of the Void |
| The Shattered King | Assemble 4 Relic Fragments (rare drops) | Unique armor: The Sundered Mantle |

### Boss Hunt system
- Weekly rotating boss hunt: one Pinnacle Boss available
- Hunter's Journal tracks completion
- First kill each week: bonus loot table
- Subsequent kills: standard loot table (still worth doing for chase items)

---

## 6. World Events

### Corruption Surge (daily)
- Three corrupted zones per day (30-minute windows)
- Announced via server message 5 minutes before start
- Party-scaled rewards

### Void Rift (weekly)
- A major Void Rift opens in a random overworld zone
- Persists for 2 hours
- Multiple waves of increasingly difficult Void enemies
- Final wave: Void Aspect (mini-boss, drops Void-specific loot)
- Community event: all players in the zone contribute kills

### Ancient Awakening (monthly)
- A dormant Aetherian construct in a random zone activates
- Requires a party to defeat
- Drops crafting materials and a chance at the set item for that zone's set

---

## 7. Seasonal Events

### Season structure
- Each season lasts 3 months
- New character required (seasonal ladder)
- Seasonal modifier changes gameplay for all characters
- Seasonal exclusive content (quests, items, cosmetics)
- At season end: characters migrate to Standard

### Season examples

**Season 1: The Ember Surge**
- All fire damage increased by 25% globally
- New enemy type: Ember Elemental (drops seasonal currency)
- Seasonal quest: discover the source of the Ember Surge
- Seasonal unique: "The Ember Mantle" — fire absorption + fire damage boost
- Seasonal leaderboard: first to L100, first to complete Ember Pinnacle Boss

**Season 2: Tide of Frost**
- New zone added temporarily: The Frozen Expanse (seasonal-only)
- Seasonal boss: The Frostbound King
- Seasonal mechanic: Frostlock — hit enemies 5 times to freeze entire zone

**Season 3: The Void Incursion**
- Temporary Void Rifts open everywhere (not just weekly)
- Seasonal item: Void Shard (extra drop, causes corruption effects)
- Narrative: reveals a second Void Scholar cell operating in Act 2 zones

---

## 8. Legendary Hunts

### The Hunt System
A directed endgame goal system:
1. The Hunt Board (in the Map Device room) posts 3 weekly targets
2. Targets are specific unique items with unusual drop conditions
3. Example: "Find 'The Broken Promise' sword — drops only from Bandit King in Corrupted Broken Road maps"
4. Completing the hunt grants: double quantity of the target item + Hunt Points
5. Hunt Points accumulate toward cosmetic rewards (not power)

### Legendary Hunt types
- **Zone-specific:** requires specific map with specific mod
- **Party-required:** drop only if 4+ players in zone
- **Night hunt:** item only drops during server night (8pm–8am)
- **Challenge hunt:** kill boss without taking damage (hardcore mode equivalent challenge)

---

## 9. Infinite Progression Systems

### The Aether Attunement
Above L70, players gain **Attunement Points** (1 per 20% of a level):
- Spend at the Attunement Shrine in the Map Device room
- 100+ nodes in a separate tree (different from the main skill tree)
- Focused on quality-of-life and incremental power: +0.5% fire damage, +2 max HP, etc.
- Visible to other players (flex system)
- No cap — can always get more

### The Void Resonance
At endgame, killing Void-touched enemies generates **Resonance**:
- Resonance pool (displayed as a bar)
- At 100 Resonance: optional Void Resonance burst (10 seconds of 50% increased damage and speed)
- Mechanic to keep high-level farming engaging

### Prestige (future — Season 3+)
A voluntary reset mechanic:
- Reset from L100 to L1 (keeping cosmetics)
- Gain a **Prestige Token** (one per prestige)
- Use Prestige Tokens to unlock previously-unavailable skill nodes
- Goal: 3 prestigious characters unlock a fourth character slot

---

## 10. Future Raid Concepts

### Act 5 Raid: The Void Prime (6-player)
- Requires T14+ completion
- 5-phase encounter against the Void Prime entity
- Each phase requires different build specialization (DPS / tank / support roles)
- 48-hour lockout (once per two days maximum)
- Guild leaderboard: fastest clear time

### Seasonal Raid: rotating per season
- Each season introduces one 4-player raid encounter
- Easier than Act 5 Raid
- Seasonal exclusive loot

---

## 11. Endgame Milestone Checklist (for future implementation)

Phase 6 implements the foundation (Acts 1 content). Endgame systems are designed here and implemented in:

| System | Target Phase |
|---|---|
| Map Device + Maps | Phase 8 |
| Nightmare Dungeons | Phase 8 |
| Boss Hunts | Phase 8 |
| World Events (Corruption Surge) | Phase 7 |
| World Events (Void Rift) | Phase 8 |
| Seasonal System | Phase 9 (launch) |
| Legendary Hunts | Phase 8 |
| Aether Attunement tree | Phase 8 |
| Guild Economy | Phase 7 |
| Future Raids | Post-launch |
