"""
Aethermoor - Minion System Engine

Minion types, stat calculation, leveling, equipment (armor/weapons), skills,
behavior AI, carry system, recovery, dismissal, presets,
and legendary abilities at level 100.

Minion XP uses the same formula as characters but multiplied by 0.6.

Expanded with:
- Minion armor classes (heavy, light, medium, ethereal, etc.)
- Minion weapon types (sword, axe, dagger, staff, etc.)
- Equipment slots for armor and weapons
- Set bonuses for minion groups
"""

import random
import json
from typing import Dict, List, Optional, Any
from pathlib import Path
from utils.helpers import calculate_xp_for_level, clamp, generate_uuid
from config import get_config

MINION_EXPANDED_DATA_PATH = Path(__file__).parent.parent.parent / "world_data" / "minions" / "minion_system_expanded.json"

def _load_minion_expanded_data() -> dict:
    """Load expanded minion system data from JSON."""
    try:
        if MINION_EXPANDED_DATA_PATH.exists():
            with open(MINION_EXPANDED_DATA_PATH, 'r') as f:
                return json.load(f)
    except Exception:
        pass
    return {}

MINION_EXPANDED_DATA = _load_minion_expanded_data()

# Minion type definitions
MINION_TYPES = {
    "skeleton": {
        "base_hp": 50,
        "base_damage": 10,
        "base_armor": 5,
        "base_evasion": 0,
        "base_accuracy": 100,
        "base_attack_speed": 1.0,
        "base_movement_speed": 2.5,
        "ai_type": "aggressive",
        "description": "Basic undead warrior. Cheap to raise, dies easily.",
        "is_raisable": True,
    },
    "zombie": {
        "base_hp": 100,
        "base_damage": 8,
        "base_armor": 20,
        "base_evasion": 0,
        "base_accuracy": 80,
        "base_attack_speed": 0.7,
        "base_movement_speed": 1.5,
        "ai_type": "defensive",
        "description": "Slow but tanky undead. Good meat shield.",
        "is_raisable": True,
    },
    "spectre": {
        "base_hp": 40,
        "base_damage": 15,
        "base_armor": 0,
        "base_evasion": 50,
        "base_accuracy": 120,
        "base_attack_speed": 1.2,
        "base_movement_speed": 3.0,
        "ai_type": "ranged",
        "description": "Ghostly minion that inherits monster abilities.",
        "is_raisable": True,
    },
    "golem": {
        "base_hp": 200,
        "base_damage": 20,
        "base_armor": 50,
        "base_evasion": 0,
        "base_accuracy": 100,
        "base_attack_speed": 0.8,
        "base_movement_speed": 2.0,
        "ai_type": "defensive",
        "description": "Elemental construct with powerful abilities.",
        "is_raisable": False,
        "variants": ["flame", "ice", "lightning", "stone"],
    },
    "demon": {
        "base_hp": 80,
        "base_damage": 25,
        "base_armor": 10,
        "base_evasion": 30,
        "base_accuracy": 110,
        "base_attack_speed": 1.3,
        "base_movement_speed": 3.5,
        "ai_type": "aggressive",
        "description": "Fierce demonic minion with high damage.",
        "is_raisable": False,
    },
    "construct": {
        "base_hp": 150,
        "base_damage": 15,
        "base_armor": 40,
        "base_evasion": 0,
        "base_accuracy": 100,
        "base_attack_speed": 0.9,
        "base_movement_speed": 1.8,
        "ai_type": "defensive",
        "description": "Mechanical guardian with utility abilities.",
        "is_raisable": False,
    },
    "spirit": {
        "base_hp": 30,
        "base_damage": 12,
        "base_armor": 0,
        "base_evasion": 80,
        "base_accuracy": 130,
        "base_attack_speed": 1.5,
        "base_movement_speed": 4.0,
        "ai_type": "support",
        "description": "Ethereal support minion that buffs allies.",
        "is_raisable": False,
    },
    "beast": {
        "base_hp": 70,
        "base_damage": 18,
        "base_armor": 15,
        "base_evasion": 40,
        "base_accuracy": 110,
        "base_attack_speed": 1.4,
        "base_movement_speed": 3.5,
        "ai_type": "pack",
        "description": "Animal companion that fights alongside you.",
        "is_raisable": False,
    },
}

# Minion skills by type
MINION_SKILLS = {
    "skeleton": ["basic_attack", "shield_bash", "war_cry"],
    "zombie": ["basic_attack", "slam", "taunt"],
    "spectre": ["basic_attack", "spell_cast", "phase_shift"],
    "golem": ["basic_attack", "elemental_burst", "taunt", "immolate"],
    "demon": ["basic_attack", "fire_breath", "leap", "enrage"],
    "construct": ["basic_attack", "repair", "shield_wall", "overcharge"],
    "spirit": ["heal", "buff_damage", "buff_speed", "shield_ally"],
    "beast": ["basic_attack", "pounce", "howl", "maul"],
}

# Legendary abilities unlocked at minion level 100
LEGENDARY_ABILITIES = {
    "skeleton": {"name": "Skeleton King", "effect": "All skeletons gain +50% damage and life", "aura": True},
    "zombie": {"name": "Plague Carrier", "effect": "On death, explodes dealing chaos damage in area", "on_death": True},
    "spectre": {"name": "Ethereal Form", "effect": "Becomes immune to all damage for 3 seconds every 30 seconds", "periodic": True},
    "golem": {"name": "Elemental Overlord", "effect": "Grants player +20% elemental damage and resistance", "aura": True},
    "demon": {"name": "Archdemon", "effect": "Deals 100% more damage but takes 50% more damage", "passive": True},
    "construct": {"name": "Self-Replicating", "effect": "Creates a copy of itself when killed (once per 60s)", "on_death": True},
    "spirit": {"name": "Guardian Angel", "effect": "Automatically revives owner once per 5 minutes", "on_death": True},
    "beast": {"name": "Alpha Predator", "effect": "All nearby minions gain +20% attack speed", "aura": True},
}


def calculate_minion_stats(minion_type: str, level: int, owner_stats: Dict[str, int] = None) -> Dict[str, int]:
    """
    Calculate minion stats based on type and level.
    Owner stats can provide bonuses (e.g., minion damage from passive tree).
    """
    base = MINION_TYPES.get(minion_type, MINION_TYPES["skeleton"])
    scale = 1 + (level - 1) * 0.12 + (level ** 1.2) * 0.015
    
    stats = {
        "hp": int(base["base_hp"] * scale),
        "damage": int(base["base_damage"] * scale),
        "armor": int(base["base_armor"] * scale),
        "evasion": int(base["base_evasion"] * scale),
        "accuracy": int(base["base_accuracy"] * (1 + level * 0.03)),
        "attack_speed": base["base_attack_speed"] * (1 + level * 0.005),
        "movement_speed": base["base_movement_speed"],
        "level": level,
    }
    
    # Apply owner bonuses
    if owner_stats:
        if "minion_damage" in owner_stats:
            stats["damage"] = int(stats["damage"] * (1 + owner_stats["minion_damage"] / 100))
        if "minion_life" in owner_stats:
            stats["hp"] = int(stats["hp"] * (1 + owner_stats["minion_life"] / 100))
        if "minion_attack_speed" in owner_stats:
            stats["attack_speed"] *= (1 + owner_stats["minion_attack_speed"] / 100)
    
    return stats


def calculate_minion_xp_for_level(level: int) -> int:
    """Calculate XP needed for a minion to reach a level (uses character formula * 0.6)."""
    config = get_config()
    base_xp = calculate_xp_for_level(level, config.XP_BASE, config.XP_EXPONENT)
    return int(base_xp * config.MINION_XP_MULTIPLIER)


def generate_minion(minion_type: str, level: int, owner_id: int,
                    owner_stats: Dict[str, int] = None) -> dict:
    """Generate a complete minion entity."""
    stats = calculate_minion_stats(minion_type, level, owner_stats)
    skills = MINION_SKILLS.get(minion_type, ["basic_attack"])
    
    # Check for legendary ability
    legendary_ability = None
    if level >= 100:
        legendary_ability = LEGENDARY_ABILITIES.get(minion_type)
    
    return {
        "id": generate_uuid(),
        "type": minion_type,
        "level": level,
        "xp": 0,
        "stats": stats,
        "current_hp": stats["hp"],
        "max_hp": stats["hp"],
        "owner_id": owner_id,
        "skills": skills,
        "ai_type": MINION_TYPES.get(minion_type, {}).get("ai_type", "aggressive"),
        "position_x": 0.0,
        "position_y": 0.0,
        "is_alive": True,
        "equipment": [],
        "legendary_ability": legendary_ability,
        "carry_data": None,  # For minion carry system
        "dismissed_at": None,
    }


def minion_ai_decision(minion: dict, target: dict, allies: list) -> dict:
    """
    Determine minion AI action based on current state.
    
    Returns:
        Action dict with type and parameters
    """
    if not minion["is_alive"]:
        return {"action": "idle"}
    
    ai_type = minion.get("ai_type", "aggressive")
    
    if ai_type == "aggressive":
        if target:
            return {"action": "attack", "target": target["id"]}
        return {"action": "move_to_owner"}
    
    elif ai_type == "defensive":
        if target and minion["current_hp"] > minion["max_hp"] * 0.3:
            return {"action": "attack", "target": target["id"]}
        return {"action": "stay_near_owner"}
    
    elif ai_type == "ranged":
        if target:
            return {"action": "ranged_attack", "target": target["id"]}
        return {"action": "move_to_owner"}
    
    elif ai_type == "support":
        # Find lowest HP ally
        lowest_ally = min(allies, key=lambda a: a.get("current_hp", 0) / max(a.get("max_hp", 1), 1), default=None)
        if lowest_ally and lowest_ally.get("current_hp", 0) < lowest_ally.get("max_hp", 1) * 0.7:
            return {"action": "heal", "target": lowest_ally["id"]}
        return {"action": "buff", "target": "owner"}
    
    elif ai_type == "pack":
        nearby_allies = [a for a in allies if a.get("is_alive")]
        if target and len(nearby_allies) >= 2:
            return {"action": "attack", "target": target["id"]}
        return {"action": "move_to_owner"}
    
    return {"action": "idle"}


def dismiss_minion(minion: dict, carry_system: dict) -> dict:
    """
    Dismiss a minion and store it in the carry system.
    The carry system tracks dismissed minions for later recovery.
    """
    minion["is_alive"] = False
    minion["dismissed_at"] = True
    
    carry_system[minion["id"]] = {
        "minion_data": minion,
        "dismissed_at": minion.get("dismissed_at"),
        "recovery_available": True,
    }
    
    return minion


def recover_minion(minion_id: str, carry_system: dict) -> Optional[dict]:
    """
    Recover a dismissed minion from the carry system.
    """
    carry_data = carry_system.get(minion_id)
    if not carry_data or not carry_data.get("recovery_available"):
        return None
    
    minion = carry_data["minion_data"]
    minion["is_alive"] = True
    minion["current_hp"] = minion["max_hp"]
    minion["dismissed_at"] = None
    
    del carry_system[minion_id]
    return minion


def get_minion_armor_class_bonus(minion_type: str, armor_class: str) -> Dict[str, Any]:
    """Get stat bonuses from an armor class for a specific minion type."""
    armor_classes = MINION_EXPANDED_DATA.get("minion_armor_classes", {})
    if armor_class not in armor_classes:
        return {"armor_bonus": 0, "evasion_bonus": 0, "speed_modifier": 1.0}
    
    ac_data = armor_classes[armor_class]
    if minion_type not in ac_data.get("available_to", []):
        return {"armor_bonus": 0, "evasion_bonus": 0, "speed_modifier": 1.0}
    
    return {
        "armor_bonus": ac_data.get("armor_bonus", 0),
        "evasion_bonus": ac_data.get("evasion_bonus", 0),
        "speed_modifier": ac_data.get("speed_modifier", 1.0)
    }


def get_minion_weapon_bonus(weapon_type: str) -> Dict[str, Any]:
    """Get stat bonuses from a weapon type."""
    weapons = MINION_EXPANDED_DATA.get("minion_weapon_types", {})
    if weapon_type not in weapons:
        return {"damage_multiplier": 1.0, "speed_bonus": 0, "block_bonus": 0, "armor_bonus": 0}
    
    wp_data = weapons[weapon_type]
    return {
        "damage_multiplier": wp_data.get("damage_multiplier", 1.0),
        "speed_bonus": wp_data.get("speed_bonus", 0),
        "block_bonus": wp_data.get("block_bonus", 0),
        "armor_bonus": wp_data.get("armor_bonus", 0),
        "spell_power_bonus": wp_data.get("spell_power_bonus", 0),
        "range_bonus": wp_data.get("range_bonus", 0)
    }


def calculate_minion_equipment_stats(minion_type: str, level: int, equipment: Dict[str, Any], owner_stats: Dict[str, int] = None) -> Dict[str, Any]:
    """
    Calculate minion stats including equipment bonuses.
    
    Args:
        minion_type: Type of minion (skeleton, zombie, etc.)
        level: Minion level
        equipment: Dict with 'armor_class' and 'weapon_type' keys
        owner_stats: Owner character stats for additional bonuses
    
    Returns:
        Dict with all calculated stats including equipment bonuses
    """
    base_stats = calculate_minion_stats(minion_type, level, owner_stats)
    
    armor_class = equipment.get("armor_class", "light")
    weapon_type = equipment.get("weapon_type", "unarmed")
    
    armor_bonus = get_minion_armor_class_bonus(minion_type, armor_class)
    weapon_bonus = get_minion_weapon_bonus(weapon_type)
    
    base_armor = base_stats.get("armor", 0)
    base_evasion = base_stats.get("evasion", 0)
    base_damage = base_stats.get("damage", 0)
    base_attack_speed = base_stats.get("attack_speed", 1.0)
    base_movement_speed = base_stats.get("movement_speed", 2.5)
    
    final_stats = {
        **base_stats,
        "armor": int(base_armor + armor_bonus["armor_bonus"]),
        "evasion": int(base_evasion + armor_bonus["evasion_bonus"]),
        "damage": int(base_damage * weapon_bonus["damage_multiplier"]),
        "attack_speed": base_attack_speed * (1 + weapon_bonus["speed_bonus"] / 100),
        "movement_speed": base_movement_speed * armor_bonus["speed_modifier"],
        "block_chance": weapon_bonus.get("block_bonus", 0),
        "spell_power": weapon_bonus.get("spell_power_bonus", 0),
        "range_bonus": weapon_bonus.get("range_bonus", 0),
        "armor_class": armor_class,
        "weapon_type": weapon_type,
        "equipment": equipment
    }
    
    return final_stats


def equip_minion_armor(minion: dict, armor_class: str) -> dict:
    """Equip a minion with a specific armor class."""
    minion_type = minion.get("type")
    armor_classes = MINION_EXPANDED_DATA.get("minion_armor_classes", {})
    
    if armor_class not in armor_classes:
        return minion
    
    if minion_type not in armor_classes[armor_class].get("available_to", []):
        return minion
    
    if "equipment" not in minion:
        minion["equipment"] = {}
    
    minion["equipment"]["armor_class"] = armor_class
    
    new_stats = calculate_minion_equipment_stats(
        minion_type, 
        minion.get("level", 1), 
        minion.get("equipment", {}),
        minion.get("owner_stats")
    )
    
    minion["stats"] = new_stats
    hp_ratio = minion.get("current_hp", 1) / max(minion.get("max_hp", 1), 1)
    minion["max_hp"] = new_stats.get("hp", 100)
    minion["current_hp"] = int(minion["max_hp"] * hp_ratio)
    
    return minion


def equip_minion_weapon(minion: dict, weapon_type: str) -> dict:
    """Equip a minion with a specific weapon type."""
    minion_type = minion.get("type")
    weapons = MINION_EXPANDED_DATA.get("minion_weapon_types", {})
    
    if weapon_type not in weapons:
        return minion
    
    if minion_type not in weapons[weapon_type].get("available_to", []):
        return minion
    
    if "equipment" not in minion:
        minion["equipment"] = {}
    
    minion["equipment"]["weapon_type"] = weapon_type
    
    new_stats = calculate_minion_equipment_stats(
        minion_type, 
        minion.get("level", 1), 
        minion.get("equipment", {}),
        minion.get("owner_stats")
    )
    
    minion["stats"] = new_stats
    hp_ratio = minion.get("current_hp", 1) / max(minion.get("max_hp", 1), 1)
    minion["max_hp"] = new_stats.get("hp", 100)
    minion["current_hp"] = int(minion["max_hp"] * hp_ratio)
    
    return minion


def get_available_armor_classes(minion_type: str) -> List[str]:
    """Get list of available armor classes for a minion type."""
    armor_classes = MINION_EXPANDED_DATA.get("minion_armor_classes", {})
    return [
        ac_id for ac_id, ac_data in armor_classes.items()
        if minion_type in ac_data.get("available_to", [])
    ]


def get_available_weapons(minion_type: str) -> List[str]:
    """Get list of available weapon types for a minion type."""
    weapons = MINION_EXPANDED_DATA.get("minion_weapon_types", {})
    return [
        wp_id for wp_id, wp_data in weapons.items()
        if minion_type in wp_data.get("available_to", [])
    ]


def calculate_set_bonus(set_id: str, equipped_pieces: List[str]) -> List[Dict[str, Any]]:
    """Calculate set bonus for a given set based on number of equipped pieces."""
    sets = MINION_EXPANDED_DATA.get("minion_set_bonuses", {}).get("sets", [])
    
    for s in sets:
        if s["id"] == set_id:
            pieces_required = s.get("pieces_required", 3)
            bonuses = s.get("bonuses", {})
            
            if len(equipped_pieces) >= 2 and "2" in bonuses:
                return bonuses["2"]
            if len(equipped_pieces) >= 3 and "3" in bonuses:
                return bonuses["3"]
            if len(equipped_pieces) >= 4 and "4" in bonuses:
                return bonuses["4"]
            if len(equipped_pieces) >= 5 and "5" in bonuses:
                return bonuses["5"]
            
            return []
    
    return []


def apply_set_bonuses_to_minion(minion: dict, set_equipment: Dict[str, List[str]]) -> dict:
    """Apply set bonuses to a minion based on its equipment and group sets."""
    if "set_bonuses" not in minion:
        minion["set_bonuses"] = []
    
    minion["set_bonuses"] = []
    
    for set_id, pieces in set_equipment.items():
        if len(pieces) >= 2:
            bonus = calculate_set_bonus(set_id, pieces)
            if bonus:
                minion["set_bonuses"].append({
                    "set_id": set_id,
                    "pieces_equipped": len(pieces),
                    "bonuses": bonus
                })
                
                for bonus_stat in bonus:
                    stat = bonus_stat.get("stat")
                    value = bonus_stat.get("value", 0)
                    
                    if stat in minion["stats"]:
                        if "percent" in stat or "multiplier" in stat:
                            minion["stats"][stat] = minion["stats"].get(stat, 0) + value
                        else:
                            minion["stats"][stat] = minion["stats"].get(stat, 0) + value
    
    return minion


def generate_preset_minion(preset_id: str, level: int, owner_id: int, owner_stats: Dict[str, int] = None) -> dict:
    """Generate a minion from a preset template."""
    presets = MINION_EXPANDED_DATA.get("minion_preset_templates", {})
    
    if preset_id not in presets:
        return None
    
    preset = presets[preset_id]
    minion_type = preset.get("minion_type", "skeleton")
    equipment = {
        "armor_class": preset.get("armor_class", "light"),
        "weapon_type": preset.get("weapon_type", "unarmed")
    }
    
    base_minion = generate_minion(minion_type, level, owner_id, owner_stats)
    
    base_minion["name"] = preset.get("name", f"{minion_type.title()} {preset_id}")
    base_minion["equipment"] = equipment
    base_minion["skills"] = preset.get("skills", MINION_SKILLS.get(minion_type, ["basic_attack"]))
    
    new_stats = calculate_minion_equipment_stats(
        minion_type, 
        level, 
        equipment,
        owner_stats
    )
    
    base_minion["stats"] = new_stats
    base_minion["max_hp"] = new_stats.get("hp", 100)
    base_minion["current_hp"] = base_minion["max_hp"]
    
    base_minion["preset_id"] = preset_id
    base_minion["description"] = preset.get("description", "")
    base_minion["stat_focus"] = preset.get("stat_focus", {})
    
    return base_minion


def get_minion_group_config(group_id: str) -> Optional[dict]:
    """Get configuration for a minion group/formation."""
    groups = MINION_EXPANDED_DATA.get("minion_groups", {})
    return groups.get(group_id)


def list_available_presets() -> List[Dict[str, Any]]:
    """List all available minion preset templates."""
    presets = MINION_EXPANDED_DATA.get("minion_preset_templates", {})
    return [
        {
            "id": preset_id,
            "name": preset.get("name"),
            "minion_type": preset.get("minion_type"),
            "armor_class": preset.get("armor_class"),
            "weapon_type": preset.get("weapon_type"),
            "description": preset.get("description")
        }
        for preset_id, preset in presets.items()
    ]
