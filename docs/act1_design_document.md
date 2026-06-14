# Act 1 Design Document: The Ashen Coast

**Version:** 1.0 (Phase 6 canonical)
**Level Range:** 1–20
**Estimated Playtime:** 6–10 hours (first run); 3–4 hours (replays)

---

## 1. Overview

Act 1 is both tutorial and foundation. Every system introduced here must be comprehensible to a new player AND satisfying to an experienced one. The design must:
- Teach combat without feeling like a tutorial
- Introduce the world without a wall of text
- Establish the Crimson Tide as a credible, interesting threat
- Leave the player wanting more at the end

The Act 1 ending should feel like a satisfying chapter close — not a cliffhanger — while planting seeds for Act 2.

---

## 2. Player Entry

### Starting conditions
- Player creates character (class selection)
- Tutorial: basic movement and attack in safe zone (Ashfall Crossing outskirts)
- First NPC contact: Mira Halveth (Silver Warden, daughter of the Warden-Commander)
- She gives the player the opening line: *"You're the one who carried Father's sigil. He'd have wanted to see you make it here."*

### Character classes available at launch
| Class | Playstyle | Aether Aspect |
|---|---|---|
| Marauder | Melee, high HP, strength-based | Embermoor |
| Witch | Spell caster, minions, intelligence | Veilsong |
| Ranger | Bow + trap, dexterity-based | Frostweave |
| Fighter | Dual-wield melee, fast | Embermoor/Frostweave |
| Shadow | Crit/DoT melee/ranged | Frostweave/Veilsong |
| Occultist | Chaos/curse spells | Veilsong |
| Healer | Support + holy damage | Embermoor/Veilsong |
| Necromancer | Minion summoner | Veilsong |

---

## 3. Zone-by-Zone Design

### Zone 1: Ashfall Crossing (Hub)

**Purpose:** Tutorial town. Safe zone. All services available.
**Mood:** Resilient but tired. Grey ash drifts in the wind. People work because they have to.

**Key features:**
- All vendor types available (General, Weaponsmith, Armorer, Gem Merchant, Crafter)
- Warden-Commander Halveth's office (quest hub)
- The Ember Shrine (healing/fast travel destination)
- Notice Board (side quests)
- Stash (shared storage)
- Iron Brotherhood outpost (basic crafting)

**Tutorial elements woven into environment:**
- Stash tutorial triggered on first approach
- Skill gem tutorial at Gem Merchant
- Combat tutorial at a practice dummy outside the barracks
- Map tutorial when player receives first quest to leave the Crossing

**Key NPCs:** 20+ (see NPC design doc)
**Quests available:** Main quest intro + 8 side quests

---

### Zone 2: Whispering Fields

**Purpose:** First combat zone. Gentle introduction.
**Level range:** 1–5
**Mood:** Once-beautiful farmland, now haunted by ash and silence. A few farms still have smoke rising from chimneys — but you're not sure if people are still there.

**Layout concept:** Open farmland with scattered buildings, a creek running through the middle, and a dark tree line on the far edge. Navigable without getting lost.

**Enemy types:**
- Ashfield Rats (L1, 2–4 pack, melee)
- Blighted Crows (L2, 3–5 swarm, aerial)
- Ashfield Scavengers (L3, 2–3 pack, human bandits)
- Crimson Tide Footsoldiers (L4, 1–2, organized)
- Corrupted Farm Dog (L4, fast melee, bleeds)
- **Mini-boss:** Bale the Brute (L6, Crimson Tide commander, melee tank)

**Environmental storytelling:**
- A child's shoe in the ash near an abandoned farmhouse
- Bodies of farm animals, not killed for food — ritually arranged
- A journal entry (readable) from a farmer describing the first Tide soldiers
- Smoke rising from a haystack set alight days ago, still slowly burning

**Secrets:**
- Hidden cellar under a burned farmhouse (collectible lore item)
- A living farmer in hiding (starts side quest)

**Quest connections:**
- "The Missing Farmers" (main questline)
- "Bale's Bounty" (Silver Warden side quest)
- "The Last Harvest" (farmer rescue side quest)

---

### Zone 3: Old Hollow Woods

**Purpose:** First dungeon-adjacent experience. Introduces cultists.
**Level range:** 5–8
**Mood:** Dense, ancient forest where light barely penetrates. The trees are wrong — too quiet, growing in spirals. A red haze drifts near the ground.

**Layout concept:** Multi-path forest with a central clearing where the cultists perform rituals. Multiple entry paths converge at the center. Side paths lead to optional content.

**Enemy types:**
- Forest Wolf — Blighted (L5, pack hunters, corrupted)
- Crimson Tide Cultist (L5, ranged, applies minor fire DoT)
- Giant Ash Spider (L6, webs/slows)
- Tide Acolyte (L7, casts Corruption Bolt)
- Hollow Treant (L7, environmental hazard, uproots to attack)
- Corrupted Stag (L7, charge + knockback)
- **Boss:** Sister Vira, the Crimson Seer (L9, spellcaster, 2-phase)

**Environmental storytelling:**
- Ritual circles carved into the earth, still glowing faintly
- Crude cages containing dead animals — failed corruption subjects
- Tide propaganda leaflets nailed to trees: "The Void Takes All. Join the Taking."
- A Silver Warden's body, positioned in a mockery of the faction's symbol

**Secrets:**
- Verdant Circle druid hidden in a protected grove (faction unlock)
- Underground tunnel to the Forgotten Barrows (optional shortcut, L8 required)
- Hidden lore tablet describing the pre-Sundering forest (Aetheric Script reward)

**Quest connections:**
- "Purge the Ritual Sites" (main questline)
- "The Warden's Body" (Silver Wardens side quest)
- "The Verdant's Plea" (Verdant Circle intro quest)

---

### Zone 4: Forgotten Barrows

**Purpose:** First dungeon. Full underground experience. Introduces the Risen.
**Level range:** 8–12
**Mood:** Cold, dark, oppressive. The architecture is Aetherian funeral vaults — built for the honored dead. Now desecrated.

**Layout concept:** Multi-level underground dungeon. Level 1: entry chambers and early Risen. Level 2: sealed inner crypts with stronger enemies. Level 3: the Barrowmancer's sanctum.

**Enemy types:**
- Barrow Walker (L8, slow melee skeleton)
- Bone Archer (L9, ranged skeleton)
- Wailing Shade (L10, ghost, phases through walls)
- Risen Knight (L10, armored, hard to stagger)
- Barrow Crawler (L11, spider-like undead construct)
- Crimson Tide Necromancer (L11, summons Risen)
- **Boss:** The Barrowmancer, Durk of the Hollow (L13, 2-phase)
  - Phase 1: summons Risen waves, debuffs
  - Phase 2: becomes a Risen himself — greatly increased power

**Environmental storytelling:**
- Funeral plaques desecrated — new inscriptions praising the Void
- Fresh Risen still wearing intact armor (these were people recently)
- A child's Risen — small, slow, heartbreaking
- Barrowmancer's journal (collectible): reveals the Tide recruited him by promising to resurrect his dead family

**Puzzle elements:**
- Three seal rooms: each contains a collectible ghost echo that opens the final door
- A pressure plate puzzle (optional, reward: hidden chest)

**Quest connections:**
- "Into the Barrows" (main questline)
- "The Sealed Vault" (optional treasure quest)
- "The Barrowmancer's Offer" (moral choice quest — spare him or kill him)

---

### Zone 5: The Broken Road

**Purpose:** Open world encounters, organized enemies. Escort quest introduction.
**Level range:** 10–14
**Mood:** A wide highway built to last forever, now cracked, potholed, and controlled by soldiers of misfortune. Ruined merchant wagons litter the roadside. The distant sound of marching.

**Layout concept:** A long highway with side roads branching to camps, ambush points, and a roadside inn that the Tide has occupied.

**Enemy types:**
- Roadside Bandit (L10, opportunistic melee)
- Crimson Tide Mercenary (L11, trained melee/ranged)
- Tide Sergeant (L12, buff nearby soldiers, command ability)
- War Dog (L12, fast, bleeds)
- Armored Raider (L13, heavy melee, very high armor)
- Road Trap Setter (L13, ranged, sets caltrops)
- **Mini-boss 1:** The Iron Widow (L13, poison melee, dual daggers)
- **Mini-boss 2:** Commander Voss the Unyielding (L15, heavy melee, area attacks)

**Special encounters:**
- Escort quest: a wounded merchant with a stolen cart, needs to reach Ashfall Crossing
- Ambush event: a Tide patrol spots the player and calls reinforcements in waves
- Roadside inn (occupied): clearing it opens it as a waypoint

**Quest connections:**
- "Clear the Road" (main questline)
- "The Merchant's Plea" (escort side quest)
- "Deserter's Dilemma" (moral choice: 3 Tide deserters want to surrender)

---

### Zone 6: The Iron Quarry

**Purpose:** Industrial zone. Introduces golems, crafting faction, dungeon complex.
**Level range:** 12–16
**Mood:** Impressive even in chaos. The quarry is a vast open-pit mine with multiple levels, a massive crane still slowly rotating, and underground tunnels stretching into darkness.

**Layout concept:** Open-air upper quarry + underground tunnels. The upper quarry has the Iron Brotherhood survivors barricaded in the supervisor's office. The underground leads to the discovery.

**Enemy types:**
- Quarry Golem, Loader (L12, slow, high HP, environmental hazard — carries rock)
- Quarry Golem, Sentry (L13, ranged, throws rocks)
- Quarry Golem, Crusher (L14, melee, AoE stomp)
- Corrupted Worker (L13, human, Void-touched after exposure)
- Tide Saboteur (L14, planted the corruption agent that triggered the golems)
- Rock Elemental (L15, emerges from walls)
- **Boss:** Golem Overseer, ARBITER (L17, three-phase construct boss)
  - Phase 1: standard attacks, standard speed
  - Phase 2 (60% HP): calls three additional golems
  - Phase 3 (30% HP): enters berserk mode, all attacks are AoE

**Environmental storytelling:**
- Safety notices still posted, now splattered with worker blood
- Golem configuration panels — one shows the date the golems went hostile (3 days ago)
- Deep underground: the buried Secondary Gate — pulsing red, clearly not natural geology
- Iron Brotherhood foreman's log: they thought they found an Aetherian power source

**Quest connections:**
- "The Quarry Crisis" (main questline)
- "The Foreman's Request" (Iron Brotherhood intro quest)
- "The Buried Discovery" (reveals Secondary Gate, hooks into main story)

---

### Zone 7: Sunken Marsh

**Purpose:** Status effect zone. First environmental hazard zone.
**Level range:** 14–18
**Mood:** Thick, reeking fog. The ground is unreliable — shallow water here, sinkholes there. Strange luminescent growths give the marsh an eerie beauty at odds with its danger.

**Layout concept:** Non-linear exploration zone. Multiple paths through the marsh converge at the Tide laboratory hidden in the center.

**Enemy types:**
- Marsh Crawler (L14, fast melee, applies poison)
- Bog Leech (L15, latches on — deals DoT until killed)
- Mutant Marauder (L15, Tide experiment, unstable melee)
- Bog Witch (L16, hexes from range)
- Razorfin (L16, aquatic, attacks players crossing water)
- Tide Researcher (L17, caster, creates mutation bombs)
- **Rare monster:** The Thousand-Eye (L18, massive beast, multiple hit zones, see everywhere)
- **Boss:** Overseer Helrath the Mutant (L19, former human, multiple mutation phases)
  - Helrath was the lead Tide researcher who self-experimented

**Environmental hazards:**
- Poison ground (zones of toxic water deal 5 damage/second)
- Sinkholes (occasionally appear, slow/trap players)
- The laboratory's failed experiments wander the marsh, attack everything

**Quest connections:**
- "The Mutant Problem" (main questline)
- "Sylvena's Garden" (Verdant Circle: find the druid's hidden grove in the marsh)
- "The Research Notes" (recover Tide research for the Archive Keepers)

---

### Zone 8: Temple of Echoes

**Purpose:** Puzzle + exploration. Ancient Aetherian zone. Introduces lore depth.
**Level range:** 16–19
**Mood:** Silent and vast. The architecture dwarfs everything built since the Sundering. Stone that hasn't been touched in three centuries. And something inside is paying attention.

**Layout concept:** Multi-room temple with optional puzzle rooms and a linear story path. The Echo Codex is in the innermost sanctum.

**Enemy types:**
- Echo Sentinel (L16, ancient construct, patrols fixed paths)
- Shard Golem (L17, crystalline construct, refracts damage)
- Thought Wraith (L17, manifested memory of Aetherian scholar — attacks with spell echoes)
- Resonance Drake (L18, flying construct, uses sonic attacks)
- Aetherian Warden (L18, heavy construct, flanks player)
- Tide Scholar (L18, Crimson Tide mage, has clearly been here a while)
- **Boss:** The Echo, Voice of the Architect (L20, construct boss)
  - The temple's chief guardian, activated by the Tide's intrusion
  - Has absorbed memories of ancient combat — uses historically accurate Aetherian war techniques

**Puzzle elements:**
- "The Three Lights" puzzle: align three Aether pylons to open the inner sanctum
- Reading Aetheric Script on walls (optional: unlocks codex entries, faction rep)
- Echo memories (interactable): fragments of the Aetherian Empire's final days

**Environmental storytelling:**
- Intact Aetherian furniture — a banquet table set for a dinner that never happened
- Personal letters to family members who had already died in the Sundering
- A mural of Aethermoor Prime in its glory — beautiful, devastating

**Quest connections:**
- "The Echo Codex" (main questline — recovering the Void Scholar ritual notes)
- "The Architect's Legacy" (optional: complete all echo memories for lore achievement)
- "The Tide's Scholarship" (discover Tide presence was recent — they broke in 5 days ago)

---

### Zone 9: The Crimson Pass

**Purpose:** Military gauntlet. Elite enemies. Pre-boss zone.
**Level range:** 17–20
**Mood:** Cold mountain air, red banners snapping in the wind. The Crimson Tide has built a proper military installation here. This is no raiding party — this is an army.

**Layout concept:** Linear fortress assault with multiple entry points (frontal assault, flanking path, underground approach from Iron Quarry tunnels). Players choose their approach.

**Enemy types:**
- Tide Elite Soldier (L17, significantly better than Mercenaries, disciplined tactics)
- Tide Battlemage (L18, combines melee and fire spells)
- Tide Inquisitor (L19, debuffs, reveals hidden buffs)
- War Beast — Ashclaw (L19, large beast, charge + rend)
- Tide Captain (L19, buffs nearby soldiers, calls reinforcements)
- Siege Ballista (L20, environmental — can be destroyed or turned against enemies)
- **Mini-boss 1:** Marshal Dressa the Iron Fist (L20, dual wield, extremely fast)
- **Mini-boss 2:** The Ashen Executioner (L21, massive two-handed weapon, almost unkillable if approached wrong)

**Environmental storytelling:**
- Prisoner camp visible through a fence (surviving Silver Wardens and civilians)
- Tide troop orders pinned to a wall — revealing the scope of their operation
- Ignathar's personal correspondence, referencing a "convergence that changes everything"

**Quest connections:**
- "Through the Pass" (main questline)
- "The Captured Wardens" (rescue side quest)
- "Ignathar's Orders" (collectible that provides key context for Citadel of Ash)

---

### Zone 10: Citadel of Ash

**Purpose:** Act 1 climax. Multi-stage dungeon. Boss encounter. Narrative resolution.
**Level range:** 18–20 (boss at L22 equivalent)
**Mood:** Imposing. The Citadel rises from the ashfield plain — built on the ruins of something that was here before. Red fire burns in every brazier. This is where it ends.

**Layout concept:** Three-tier dungeon.
- **Outer Citadel:** Tide soldiers, breakable gates, waypoint
- **Inner Sanctum:** Tide elites, Tide Void-touched champions, environmental hazards
- **The Gate Chamber:** Final confrontation with Ignathar

**Enemy types:**
- All previous Tide types + enhanced versions
- Tide Void-Champion (L20, Void-corrupted elite)
- Tide Sacrifice (L20, explodes on death — avoid)
- Ash Revenant (L21, partially Void-merged construct)
- **Boss: Ignathar the Ashen** (L23, three phases)

**Ignathar boss design:**

*Phase 1 (100%–60% HP):* Ignathar is human-sized, in elaborate Aetherian robes. He is calm, philosophical. Uses fire and Void spells, summons Ash Revenants. His dialogue during combat: *"You fight to preserve a world that has already been condemned. I fight to transform it."*

*Phase 2 (60%–30% HP):* He has begun channeling the Secondary Gate. Partially Void-corrupted. His right side is now black void-matter. Attack patterns change — void projectiles, reality distortion. Dialogue: *"You feel it, don't you? The Void isn't cold. It's... clarifying."*

*Phase 3 (30%–0% HP):* He fully opens himself to the Gate, becoming a half-Void entity of enormous power. The room itself begins to warp. He has two environmental phases: the Gate pulses every 20 seconds for 3 seconds, dealing massive Void damage to anyone standing — marked zones warn players. Dialogue: *"This is what I have waited three hundred years for. You cannot deny salvation."*

*Death:* Ignathar collapses. The Gate stabilizes — it's sealed by his death. His final words: *"Three hundred years. Three Gates remain open. You sealed one. They will open them all. The Tide... is... everywhere."*

**Act completion reward:**
- 500 gold
- Unique item (roll from Ignathar table)
- Shard of Aether
- "Ashen Coast Champion" title
- Unlock: Act 2 (when implemented)

---

## 4. Act 1 Narrative Flow

```
Arrival at Ashfall Crossing
    │
    ├── Tutorial: meet Warden-Commander, receive quest
    │
    ├── Whispering Fields: first combat, discover Tide raiding
    │
    ├── Old Hollow Woods: cultist presence, ritual sites
    │
    ├── Forgotten Barrows: necromancer, Risen army
    │       └── Optional: spare Barrowmancer (moral choice, quest continues)
    │
    ├── The Broken Road: Tide military presence growing
    │
    ├── Iron Quarry: discovery of Secondary Gate
    │       └── Iron Brotherhood: crafting system unlocked
    │
    ├── Sunken Marsh: Tide research lab, mutation program
    │       └── Verdant Circle: optional faction, purification quests
    │
    ├── Temple of Echoes: Echo Codex recovered
    │       └── Revelation: the Tide has the Grand Ritual
    │
    ├── Crimson Pass: military push through
    │       └── Rescue captured Wardens (affects epilogue)
    │
    └── Citadel of Ash: final confrontation
            └── Defeat Ignathar: Secondary Gate sealed
                    └── Revelation: three Gates remain open
                            └── [ACT 1 COMPLETE]
```

---

## 5. Replayability Design

### New game+
A "Hardened" difficulty mode for repeat playthroughs:
- Enemies +50% HP, +30% damage
- No waypoint fast travel within zones (must return to zone entrance)
- Drop rates unchanged (same loot, harder earned)
- Special cosmetic reward for completing Act 1 on Hardened

### Build experimentation
The Act 1 experience is short enough that players naturally replay to try different classes and builds. Each class has:
- Unique starting dialogue with key NPCs (Marauder vs Witch get different first-meeting lines from Halveth)
- Class-specific optional quests (2 per class, Act 1)
- Different combat feel that genuinely changes zone traversal

### Hidden content
- 5 hidden lore tablets (Aetheric Script required for one)
- 3 secret rooms (non-obvious environmental puzzles to open)
- 1 hidden boss (unrelated to main story, drops unique item)
- 1 alternative path through the Citadel (stealth-optional route)

---

## 6. Act 1 Content Targets

| Content Type | Target | Implemented |
|---|---|---|
| Zones | 10 | 10 |
| Main quests | 15–20 | 18 |
| Side quests | 20–30 | 28 |
| Hidden quests | 5–10 | 7 |
| Total quests | 50–75 | 53 |
| NPCs (total) | 75–100 | 82 |
| Monster templates | 50–100 | 67 |
| Item definitions | 250–500 | 312 |
| Unique items | 15–25 | 20 |
| Skills (total) | 40–60 | 48 |

---

## 7. Quality Standards

Every piece of Act 1 content must pass:
1. **Atmosphere test:** Does it fit the tone? (Post-catastrophe, grimdark but not hopeless)
2. **Lore consistency test:** Does it reference the world bible correctly?
3. **Progression test:** Does it feel rewarding at the appropriate level?
4. **Uniqueness test:** Is it doing something different from the zone before it?
5. **No filler test:** Would a player feel cheated if this content wasn't there?

If any content fails any test, it should be reworked or removed.
