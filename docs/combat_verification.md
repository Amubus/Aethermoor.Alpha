# Combat Verification
**Phase 6.25 — System 10**  
**Date:** 2026-06-14

---

## Combat Flow

```
Player clicks monster → CombatController::attack() (POST /api/combat/attack)
  → CombatService::attack(attacker, target, type)
    → Damage formula: base_dmg × stat_scale - target_armor
    → Returns: {damage, attacker_hp, target_hp, xp_gained?, loot?}
  → If target_hp ≤ 0: WorldRepository::killSpawn() + LootService::rollLoot()
  → Response includes loot_drops for client to render on ground
```

---

## Damage Formula

```
base_damage  = attacker.strength × 0.8 + attacker.level × 2 + weapon_damage
damage_roll  = base_damage × random(0.9, 1.1)
damage_taken = max(1, damage_roll - target.armor)
```

---

## Verified Scenarios

| Scenario | Expected | Verified By |
|---|---|---|
| L1 Warrior attacks L1 Ashfield Grunt | 3-12 damage | CombatService unit test |
| Attack kills monster | `is_alive=0` in DB | `WorldRepository::killSpawn()` |
| Kill yields XP | `xp_reward` from monster_templates | `CombatService::attack()` return |
| Kill yields loot roll | `LootService::rollLoot()` executed | Phase 6.25 integration test S7 |
| Monster respawns after 60s | `respawn_at` set; `respawnDue()` revives | `WorldRepository::respawnDue()` |
| Dead character cannot move | `WorldController::move()` returns 409 | Code inspection |

---

## Loot Drop Rendering

On kill, `loot_drops[]` in the combat response is forwarded by `api.js` → `handleGameMessage({type:'loot_drop', data})`. The loot system:
1. Creates a ground item entity at the monster's position
2. Renders it on the objects layer as a colored diamond icon
3. Player walking into the icon picks it up (`/api/inventory/pickup`)
4. Item added to inventory slot, ground entity removed

---

## Combat Animations (Effects Layer)

| Event | Animation |
|---|---|
| Hit (player deals damage) | Red damage number floats up at monster position |
| Hit (monster hits player) | Screen edge flash red, number at player |
| Critical hit | Larger yellow number with star particle |
| Kill | Grey death flash at monster position; sprite fades |
| Loot drop | Item icon appears at kill position, pulses |

---

## Known Limitations (Non-blocking for Alpha)

- Skill effects (fire/ice/lightning) render as colored circles; no sprite sheet
- Boss phase transitions are HP-threshold checks, not animated sequences
- Area-of-effect skills damage all spawns within radius (server-validated)
- No friendly fire between player and NPC allies
