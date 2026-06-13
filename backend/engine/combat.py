"""
Aethermoor - Combat Engine

Full combat resolution using calculate_damage from helpers.
Handles attack validation, skill execution, cooldown tracking,
buff/debuff system, damage over time, life/mana leech,
block/dodge/evasion mechanics, and critical strikes.
"""

import random
import logging
from typing import Dict, List, Optional, Any, Tuple
from datetime import datetime, timezone, timedelta

from utils.helpers import calculate_damage, clamp, now_utc
from config import get_config

logger = logging.getLogger("aethermoor.combat")

# Active buff/debuff definitions
BUFF_TYPES = {
    "power_charges": {"max_stacks": 3, "effect_per_stack": {"crit_chance": 5}},
    "frenzy_charges": {"max_stacks": 3, "effect_per_stack": {"attack_speed": 5, "movement_speed": 3}},
    "endurance_charges": {"max_stacks": 3, "effect_per_stack": {"armor": 5, "fire_resistance": 5}},
    "fortify": {"max_stacks": 1, "effect": {"damage_taken_reduction": 20}},
    "onslaught": {"max_stacks": 1, "effect": {"attack_speed": 20, "cast_speed": 20, "movement_speed": 20}},
    "phasing": {"max_stacks": 1, "effect": {"movement_speed": 10}},
}

DEBUFF_TYPES = {
    "vulnerability": {"max_duration": 5, "effect": {"physical_damage_taken": 20}},
    "flammability": {"max_duration": 5, "effect": {"fire_damage_taken": 25, "fire_resistance": -15}},
    "frostbite": {"max_duration": 5, "effect": {"cold_damage_taken": 25, "cold_resistance": -15}},
    "conductivity": {"max_duration": 5, "effect": {"lightning_damage_taken": 25, "lightning_resistance": -15}},
    "despair": {"max_duration": 5, "effect": {"chaos_damage_taken": 20}},
    "blind": {"max_duration": 4, "effect": {"accuracy": -30}},
    "bleed": {"max_duration": 5, "effect": {"dot_physical": True, "damage_per_sec": 10}},
    "poison": {"max_duration": 4, "effect": {"dot_chaos": True, "damage_per_sec": 15}},
}


class CombatState:
    """
    Tracks the combat state for a character or monster.
    Includes buffs, debuffs, cooldowns, and DoT effects.
    """

    def __init__(self, entity_id: int):
        self.entity_id = entity_id
        self.buffs: Dict[str, dict] = {}
        self.debuffs: Dict[str, dict] = {}
        self.cooldowns: Dict[str, float] = {}
        self.dots: List[dict] = []  # Damage over time effects
        self.leech_effects: List[dict] = []  # Life/mana leech tracking
        self.combat_start = None
        self.last_action_time = 0

    def apply_buff(self, buff_name: str, duration: float = 10, stacks: int = 1) -> bool:
        """Apply a buff to the entity."""
        buff_def = BUFF_TYPES.get(buff_name)
        if not buff_def:
            return False
        
        max_stacks = buff_def.get("max_stacks", 1)
        current = self.buffs.get(buff_name, {"stacks": 0, "expires_at": 0})
        current["stacks"] = min(max_stacks, current["stacks"] + stacks)
        current["expires_at"] = now_utc() + timedelta(seconds=duration)
        self.buffs[buff_name] = current
        return True

    def apply_debuff(self, debuff_name: str, duration: float = None, source_damage: float = 0) -> bool:
        """Apply a debuff to the entity."""
        debuff_def = DEBUFF_TYPES.get(debuff_name)
        if not debuff_def:
            return False
        
        if duration is None:
            duration = debuff_def.get("max_duration", 5)
        
        self.debuffs[debuff_name] = {
            "expires_at": now_utc() + timedelta(seconds=duration),
            "source_damage": source_damage,
            "effect": debuff_def.get("effect", {}),
        }
        return True

    def apply_dot(self, damage_per_sec: float, duration: float, damage_type: str = "physical"):
        """Apply a damage over time effect."""
        self.dots.append({
            "damage_per_sec": damage_per_sec,
            "duration": duration,
            "remaining": duration,
            "damage_type": damage_type,
            "applied_at": now_utc(),
        })

    def apply_leech(self, amount: float, duration: float, leech_type: str = "life"):
        """Apply a life or mana leech effect."""
        self.leech_effects.append({
            "total": amount,
            "remaining": amount,
            "duration": duration,
            "remaining_duration": duration,
            "type": leech_type,
        })

    def tick_dots(self) -> List[dict]:
        """
        Process all active DoT effects.
        Returns list of damage events.
        """
        damage_events = []
        now = now_utc()
        
        for dot in self.dots[:]:
            elapsed = (now - dot["applied_at"]).total_seconds()
            if elapsed >= dot["duration"]:
                self.dots.remove(dot)
                continue
            
            damage = dot["damage_per_sec"]
            damage_events.append({
                "damage": damage,
                "damage_type": dot["damage_type"],
                "source": f"dot_{dot['damage_type']}",
            })
        
        return damage_events

    def tick_leech(self) -> Dict[str, float]:
        """Process leech effects and return amounts recovered."""
        recovered = {"life": 0, "mana": 0}
        now = now_utc()
        
        for leech in self.leech_effects[:]:
            if leech["remaining"] <= 0:
                self.leech_effects.remove(leech)
                continue
            
            # Leech 2% of total per tick (standard PoE-style leech rate)
            tick_amount = min(leech["total"] * 0.02, leech["remaining"])
            recovered[leech["type"]] += tick_amount
            leech["remaining"] -= tick_amount
        
        return recovered

    def expire_effects(self):
        """Remove expired buffs and debuffs."""
        now = now_utc()
        
        expired_buffs = [
            name for name, data in self.buffs.items()
            if now >= data["expires_at"]
        ]
        for name in expired_buffs:
            del self.buffs[name]
        
        expired_debuffs = [
            name for name, data in self.debuffs.items()
            if now >= data["expires_at"]
        ]
        for name in expired_debuffs:
            del self.debuffs[name]

    def is_on_cooldown(self, skill_name: str) -> bool:
        """Check if a skill is on cooldown."""
        if skill_name not in self.cooldowns:
            return False
        return now_utc().timestamp() < self.cooldowns[skill_name]

    def set_cooldown(self, skill_name: str, duration: float):
        """Set cooldown for a skill."""
        self.cooldowns[skill_name] = now_utc().timestamp() + duration

    def get_stat_modifiers(self) -> Dict[str, float]:
        """Get all active stat modifiers from buffs and debuffs."""
        modifiers = {}
        
        for buff_name, buff_data in self.buffs.items():
            buff_def = BUFF_TYPES.get(buff_name, {})
            effect = buff_def.get("effect_per_stack", buff_def.get("effect", {}))
            stacks = buff_data.get("stacks", 1)
            for stat, value in effect.items():
                modifiers[stat] = modifiers.get(stat, 0) + value * stacks
        
        for debuff_name, debuff_data in self.debuffs.items():
            effect = debuff_data.get("effect", {})
            for stat, value in effect.items():
                modifiers[stat] = modifiers.get(stat, 0) + value
        
        return modifiers

    def to_dict(self) -> dict:
        return {
            "entity_id": self.entity_id,
            "buffs": {k: {"stacks": v["stacks"], "expires_at": v["expires_at"].isoformat()}
                      for k, v in self.buffs.items()},
            "debuffs": {k: {"expires_at": v["expires_at"].isoformat(), "effect": v["effect"]}
                        for k, v in self.debuffs.items()},
            "dots": [{"damage_per_sec": d["damage_per_sec"], "duration": d["duration"],
                      "damage_type": d["damage_type"]} for d in self.dots],
            "leech_effects": [{"type": l["type"], "remaining": l["remaining"]}
                              for l in self.leech_effects],
        }


def resolve_attack(attacker: dict, defender: dict, base_damage: float,
                   damage_type: str = "physical") -> dict:
    """
    Resolve a single attack between attacker and defender.
    
    Args:
        attacker: Dict with accuracy, crit_chance, crit_multiplier
        defender: Dict with evasion, armor, block_chance, block_reduction, resistances
        base_damage: Base damage of the attack
        damage_type: Type of damage
    
    Returns:
        Combat result dict
    """
    result = calculate_damage(
        base_damage=base_damage,
        accuracy=attacker.get("accuracy", 100),
        evasion=defender.get("evasion", 0),
        armor=defender.get("armor", 0),
        block_chance=defender.get("block_chance", 0),
        block_reduction=defender.get("block_reduction", 0.5),
        crit_chance=attacker.get("crit_chance", 5),
        crit_multiplier=attacker.get("crit_multiplier", 1.5),
        resistances=defender.get("resistances", {}),
        damage_type=damage_type,
    )
    return result


def resolve_skill(attacker: dict, defender: dict, skill_data: dict) -> dict:
    """
    Resolve a skill-based attack.
    
    Args:
        attacker: Attacker stats
        defender: Defender stats
        skill_data: Skill definition with damage_effectiveness, damage_type, etc.
    
    Returns:
        Combat result dict
    """
    base_damage = attacker.get("base_damage", 10)
    effectiveness = skill_data.get("damage_effectiveness", 1.0)
    damage_type = skill_data.get("damage_type", "physical")
    
    # Apply skill-specific modifiers
    modified_damage = base_damage * effectiveness
    
    # Apply attacker buffs
    modifiers = attacker.get("stat_modifiers", {})
    if "spell_damage" in modifiers and skill_data.get("gem_class") == "spell":
        modified_damage *= (1 + modifiers["spell_damage"] / 100)
    if "attack_speed" in modifiers and skill_data.get("gem_class") == "attack":
        modified_damage *= (1 + modifiers["attack_speed"] / 100)
    
    result = resolve_attack(attacker, defender, modified_damage, damage_type)
    result["skill_name"] = skill_data.get("name", "unknown")
    
    return result


def apply_leech(attacker_state: "CombatState", damage_dealt: float,
                leech_percent: float = 5, leech_type: str = "life"):
    """Apply life or mana leech based on damage dealt."""
    leech_amount = damage_dealt * (leech_percent / 100)
    attacker_state.apply_leech(leech_amount, duration=5.0, leech_type=leech_type)


def check_evasion(evasion: int, accuracy: int) -> bool:
    """Check if an attack is evaded."""
    if evasion <= 0:
        return False
    hit_chance = accuracy / (accuracy + evasion)
    hit_chance = clamp(hit_chance, 0.05, 0.95)
    return random.random() > hit_chance


def check_block(block_chance: float) -> bool:
    """Check if an attack is blocked."""
    if block_chance <= 0:
        return False
    return random.random() < (block_chance / 100.0)


def check_critical(crit_chance: float) -> bool:
    """Check if an attack is a critical strike."""
    if crit_chance <= 0:
        return False
    return random.random() < (crit_chance / 100.0)
