# Aethermoor — Combat Foundation (Phase 1)

> **Code:** `backend_php/src/Services/CombatService.php`, `LootService.php`,
> `CharacterService.php`, `backend_php/src/Controllers/CombatController.php`.
> **Principle:** server-authoritative, **data-driven**, deterministic-when-seeded.
> No hardcoded skills — all coefficients come from item/monster/skill data.

## Design tenets
1. **The server decides everything.** The client never sends damage; it sends intent (`attack spawn_id`). All math runs server-side.
2. **Pure + seedable.** `CombatService` methods are pure functions; passing `seed` makes outcomes deterministic, enabling unit tests and future Python-parity vectors.
3. **Data-driven.** Damage/armor/resist/xp/gold/loot derive from `item_templates`, `monster_templates`, and equipped gear — not constants in code.

## The attack round (`POST /api/combat/attack`)
1. Load + **authorize** the character (owner check) and target spawn (alive, same zone).
2. Compute attacker effective stats from attributes + equipped gear (`CharacterService::combatStats`).
3. **Player → monster** via `resolveAttack()`.
4. If the monster **dies** → `handleKill()` (transactional): mark spawn dead + schedule respawn, award XP (`grantExperience`, may level up), award gold, roll loot (`LootService`) into the bag.
5. Else → persist monster HP, then **monster → player** counter-attack; if the player's HP hits 0, mark `is_dead`.
6. Return a structured result (`player_attack`, optional `kill`, optional `monster_attack`).

## Damage formula (`CombatService::resolveAttack`)
```
raw        = (weapon_damage + strength * 0.5) * skill_coeff
raw       *= variance            // 0.90 .. 1.10 (seeded)
if crit:  raw *= 1.5             // crit chance below
phys_red   = armor / (armor + 100)        // diminishing returns, 0..<1
after      = raw * (1 - phys_red)
if element: after *= (1 - clamp(resist[element], -100, 75) / 100)
final      = max(1, round(after))         // never below 1
```

### Critical hits
```
crit_chance = max(0, 0.05 + dexterity*0.002 + crit_bonus)
crit = true  if crit_chance >= 1.0
       false if crit_chance <= 0
       else rng() < min(0.95, crit_chance)   // capped so normal builds never guaranteed
```

### Armor & resistance
- **Armor** mitigates physical via diminishing-returns curve `armor/(armor+100)` (e.g. 100 armor ≈ 50% reduction).
- **Resistances** are per-element percentages, clamped to **[-100, +75]** (75% cap), applied when an attack has an `element`.

## Rewards
- **XP:** `monster_templates.xp_reward` (seeded as `level*12`). `CharacterService::grantExperience` applies it, processing multiple level-ups in one call.
- **Gold:** uniform in `[gold_min, gold_max]` (seedable).
- **Loot:** `LootService::roll(loot_table)` — each `{template_key, chance}` rolls independently; drops that have a valid template are instantiated and placed in the bag.

## Leveling (`CharacterService`)
```
xp_to_next(level) = round(100 * level^1.5)        // smooth super-linear
max_hp(vit,lvl)   = 40 + vit*6 + lvl*8
max_mana(int,lvl) = 10 + int*4 + lvl*2
```
On level-up: +1 to each attribute (steady growth; archetype weighting is a Phase 2 refinement), recompute max HP/mana, and refill to full.

## Death & respawn
- Player death sets `is_dead`; actions are blocked until `POST /api/combat/respawn` (revives at full HP in the starter zone).
- Monster death schedules `respawn_at = now + 60s`; `WorldRepository::respawnDue()` (cron + lazy on zone load) revives due spawns.

## Determinism & testing
`CombatService`/`LootService` accept a `seed`; with a fixed seed the same inputs always produce the same outputs. Unit tests in `tests/unit/CombatServiceTest.php` cover determinism, armor mitigation, crit extremes, lethal kills, reward bounds, and the damage floor. This is the hook for **Python→PHP parity vectors** when the full combat depth is ported.

## Phase 1 scope vs later
- **In v1:** basic attack/counter loop, armor/resist/crit, XP/gold/loot, death/respawn.
- **Later:** skill/gem execution, status effects, dual-wielding, accuracy/evasion, AoE, the full passive-tree stat aggregation (~3,400 skill entities exist in content and are ported in Phase 1-proper / Phase 2).
