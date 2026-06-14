# Aethermoor Economy Design Bible

**Version:** 1.0 (Phase 6 canonical)

---

## 1. Design Philosophy

The Aethermoor economy is built on three principles:
1. **Earned wealth feels meaningful** — finding 500 gold after a hard dungeon should feel like a real reward
2. **Gold has genuine utility** — every gold piece has a plausible use so accumulation doesn't become pointless
3. **No runaway inflation** — new players shouldn't be priced out of basic services

The economy is **player-driven but server-mediated** — vendors set baseline prices, but player crafting and trade create the emergent economy.

---

## 2. Currencies

### Primary Currency: Gold

Gold is the universal medium of exchange. Every vendor, repair station, and service uses gold.

**Act 1 gold flow:**
| Source | Amount |
|---|---|
| Common monster kill | 1–10g |
| Elite monster kill | 5–30g |
| Boss kill | 50–300g |
| Quest completion (minor) | 20–150g |
| Quest completion (major) | 100–500g |
| Vendor selling loot | 5–200g per item |
| Dungeon chest | 30–150g |

**Act 1 gold costs:**
| Expense | Cost |
|---|---|
| Vendor Normal weapon (L1-5) | 15–50g |
| Vendor Normal weapon (L10-20) | 80–200g |
| Vendor Magic weapon | 150–500g |
| Health flask (small) | 20g |
| Health flask (medium) | 75g |
| Waypoint fast travel | Free |
| Item identification (vendor) | 15g |
| Crafting material from vendor | 30–200g |
| Stash expansion tab | 500g |

### Secondary Currency: Crafting Orbs

Crafting orbs function as a second tier of currency — more valuable than gold, used for modifying items. They drop from monsters and can be sold to vendors for gold (but the exchange rates make selling them suboptimal — better to use them).

**Orb exchange rates (vendor buy price):**
| Orb | Vendor pays |
|---|---|
| Scroll of Identification | 5g |
| Orb of Alteration | 25g |
| Orb of Augmentation | 15g |
| Orb of Transmutation | 20g |
| Orb of Alchemy | 80g |
| Orb of Chance | 60g |
| Chaos Orb | 300g |
| Orb of Exaltation | 500g |
| Divine Orb | 1,000g |
| Shard of Aether | 2,000g |

### Tertiary Currency: Aether Fragments (Endgame — future)
Used in map-level crafting. Not present in Act 1.

---

## 3. Trading Philosophy

### Act 1: No direct player trading
Players cannot trade items directly in Act 1. This is intentional:
- Prevents a secondary market from forming before the economy is established
- Ensures item drops feel personally meaningful (found it yourself)
- Avoids gold-selling and account-sharing exploits at launch

### Future: Trade Post (Season 2+)
A bulletin-board style trade system:
- Post items for gold (no direct barter)
- Prices player-set with vendor floor as reference
- 10% market fee on sales (gold sink)
- Items listed for max 72 hours

---

## 4. Gold Sinks

Gold without sinks inflates — every vendor-purchased item gets cheap, wealth accumulates pointlessly. Planned gold sinks:

| Sink | Cost | Availability |
|---|---|---|
| Stash tab expansion | 500g per tab (max 20 tabs) | Always |
| Skill respec (1 node) | 100g × current level | Always |
| Full skill respec | 50g × current level per node | Once per 24 hours |
| Character rename | 200g | Always |
| Waypoint inscription (mark a point) | 50g | Always |
| Item repair (future — if durability added) | 5–50g | Future |
| Enchant slot (future) | 500–2,000g | Future crafting bench |
| Premium stash tab (cosmetic labeling) | 1,000g | Always |

**Target sink rate:** Players should spend 30–40% of earned gold on sinks by L20.

---

## 5. Vendor Economy

### Vendor inventory rotation
Vendors refresh their inventory every **in-game day** (real time: 4 hours). Special vendors (faction-locked) refresh weekly.

### Vendor pricing model
Vendor sell prices = fixed by item level and rarity:
- Normal: `item_level × 8` gold
- Magic: `item_level × 20` gold
- Rare: `item_level × 50` gold
- Epic: `item_level × 120` gold
- Unique: not sold by vendors (exception: specific story items)

Player sell prices (selling TO vendor) = 30% of vendor buy price.

### Vendor types (Act 1)
| Vendor | Sells | Location |
|---|---|---|
| General Merchant | Flasks, basic gear, currency | Ashfall Crossing |
| Weaponsmith | Weapons (Normal and Magic) | Ashfall Crossing |
| Armorer | Armor (Normal and Magic) | Ashfall Crossing |
| Gem Merchant | Skill Gems | Ashfall Crossing |
| Crafting Supplier | Crafting materials and orbs | Ashfall Crossing + Iron Quarry |
| Iron Brotherhood Crafter | Advanced recipes, rare materials | Iron Quarry |
| Warden Quartermaster | Faction-locked gear | Warden outposts |

---

## 6. Crafting Materials Economy

### Act 1 materials and sources
| Material | Source | Uses |
|---|---|---|
| Corrupted Aether Shard | Cultist enemies, chests in ruins | Corruption crafting, advanced recipes |
| Bone Fragment | Undead enemies, Forgotten Barrows | Bone gear recipes |
| Ashstone | Mining nodes in Iron Quarry | Armor reinforcement |
| Marshweed Extract | Plant nodes in Sunken Marsh | Flask enhancements |
| Rune Fragment | Temple of Echoes, construct enemies | Rune inscriptions (passive bonuses) |
| Crimson Tide Seal | Crimson Tide enemies, Crimson Pass | Faction vendor currency |
| Aether Core | Act boss — Ignathar | Highest-tier crafting |

### Material stacking limits
- Standard materials: stacks of 99
- Rare materials (Rune Fragment, Aether Core): stacks of 10

---

## 7. Anti-Inflation Controls

### Supply-side controls
- Monster respawn timers (10 minutes between full zone resets) prevent infinitely farming gold
- Gold drops soft-cap: `gold_per_hour_max = level × 200` (bonus gold above this is reduced 50%)
- Rare materials are **level-gated** — Aether Cores cannot be found below L18

### Demand-side controls
- Skill respec cost scales with level (expensive to rebuild at high level)
- Stash expansion is permanent cost investment
- Crafting has failure states (corruption risk)

### Vendor price floors
Vendor prices are static and do not decrease based on supply. This prevents the economy from collapsing when items become common.

---

## 8. Loot Sink Systems

Several systems exist specifically to consume excess loot (preventing inventory bloat and gold accumulation from mindless vendoring):

### Salvaging (Iron Brotherhood workbench)
Convert unwanted items → crafting materials:
- Normal item → 1 random material
- Magic item → 1–2 materials + small Orb chance
- Rare item → 2–4 materials + Orb (guaranteed)
- Epic item → 3–5 materials + rare Orb
- Unique item → Unique material (class-specific essence)

### Distillation
Combine 5 of the same crafting material → 1 higher-tier version (prevents low-tier material overflow).

### Donation box (Ashfall Crossing)
NPCs need supplies. Donate items/gold → **faction reputation** (not gold equivalent). This sinks items that would otherwise be vendored.

---

## 9. Future Economy Design

### Guild Economy (Phase 7)
- Guild stash (shared pool)
- Guild crafting station
- Guild bounties (gold rewards for member contributions)

### Seasonal Economy
- Seasonal orb: "Ember Fragment" — currency that resets each season
- Seasonal leaderboard rewards (cosmetics, not gold)
- At season end: all seasonal currency converts to Standard at 20% value

### Future Market Design (Season 2+)
- Trade Post with 10% fee
- Price history charts
- "Whisper" system (player-to-player item offers, not direct trade)
- Anti-manipulation detection (price history alerts)

---

## 10. Economy Monitoring Targets

Track these metrics at launch and adjust:
- **Average gold/hour at L10:** Target 400–600g
- **Average gold/hour at L20:** Target 800–1,400g
- **Time to afford medium flask:** Target 15–30 minutes play
- **Crafting orb per player per hour:** Target 2–5 Alterations, 0.5–1 Alchemies
- **Vendor purchase rate:** Target 20–30% of player gold spent at vendors (not accumulated)
