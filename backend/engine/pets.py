"""
Aethermoor - Pet Behavior System

Pet behavior modes, skill system, loyalty system,
equipment, and pet types (combat, utility, cosmetic, gathering).
"""

import random
from typing import Dict, List, Optional
from utils.helpers import distance, clamp

PET_BEHAVIORS = {
    "follow": {"description": "Follows the owner closely", "aggro_range": 0, "return_distance": 10},
    "aggressive": {"description": "Attacks nearby enemies", "aggro_range": 15, "return_distance": 25},
    "defensive": {"description": "Protects the owner", "aggro_range": 10, "return_distance": 15},
    "passive": {"description": "Does not attack unless attacked", "aggro_range": 3, "return_distance": 20},
    "gather": {"description": "Searches for gathering nodes", "aggro_range": 0, "return_distance": 30},
}

PET_SKILLS = {
    "combat": [
        {"name": "Bite", "type": "attack", "damage_mult": 1.0, "cooldown": 2},
        {"name": "Growl", "type": "debuff", "effect": "enemy_damage_reduction", "value": -10, "cooldown": 8},
        {"name": "Pounce", "type": "attack", "damage_mult": 1.5, "cooldown": 5},
        {"name": "Howl", "type": "buff", "effect": "owner_damage", "value": 10, "cooldown": 15},
    ],
    "utility": [
        {"name": "Fetch", "type": "utility", "effect": "auto_pickup", "value": 5, "cooldown": 0},
        {"name": "Scout", "type": "utility", "effect": "reveal_map", "value": 20, "cooldown": 30},
        {"name": "Guard", "type": "buff", "effect": "owner_armor", "value": 15, "cooldown": 20},
    ],
    "cosmetic": [
        {"name": "Dance", "type": "emote", "effect": "animation", "value": 0, "cooldown": 10},
        {"name": "Sit", "type": "emote", "effect": "animation", "value": 0, "cooldown": 5},
        {"name": "Trick", "type": "emote", "effect": "animation", "value": 0, "cooldown": 15},
    ],
    "gathering": [
        {"name": "Sniff", "type": "gathering", "effect": "detect_nodes", "value": 15, "cooldown": 10},
        {"name": "Dig", "type": "gathering", "effect": "bonus_yield", "value": 20, "cooldown": 0},
        {"name": "Track", "type": "gathering", "effect": "find_rare_nodes", "value": 10, "cooldown": 30},
    ],
}

PET_TYPES = {
    "combat": {
        "base_stats": {"hp": 100, "damage": 15, "armor": 10, "speed": 3.0},
        "skill_pool": PET_SKILLS["combat"],
        "loyalty_effect": "damage_bonus",
    },
    "utility": {
        "base_stats": {"hp": 80, "damage": 5, "armor": 5, "speed": 3.5},
        "skill_pool": PET_SKILLS["utility"],
        "loyalty_effect": "utility_bonus",
    },
    "cosmetic": {
        "base_stats": {"hp": 50, "damage": 1, "armor": 0, "speed": 2.5},
        "skill_pool": PET_SKILLS["cosmetic"],
        "loyalty_effect": "xp_bonus",
    },
    "gathering": {
        "base_stats": {"hp": 60, "damage": 3, "armor": 5, "speed": 3.0},
        "skill_pool": PET_SKILLS["gathering"],
        "loyalty_effect": "gathering_bonus",
    },
}


def calculate_pet_stats(pet_type: str, level: int, loyalty: int) -> Dict[str, int]:
    """Calculate pet stats based on type, level, and loyalty."""
    base = PET_TYPES.get(pet_type, PET_TYPES["combat"])["base_stats"]
    scale = 1 + (level - 1) * 0.1
    
    loyalty_mult = 0.5 + (loyalty / 100) * 0.5  # 0.5x at 0 loyalty, 1.0x at 100
    
    return {
        "hp": int(base["hp"] * scale * loyalty_mult),
        "damage": int(base["damage"] * scale * loyalty_mult),
        "armor": int(base["armor"] * scale),
        "speed": base["speed"],
    }


def update_loyalty(current_loyalty: int, action: str) -> int:
    """
    Update pet loyalty based on actions.
    
    Actions: feed, play, fight, neglect, dismiss
    """
    changes = {
        "feed": 5,
        "play": 3,
        "fight_win": 2,
        "fight_lose": -3,
        "neglect": -5,
        "dismiss": -2,
        "level_up": 5,
    }
    
    change = changes.get(action, 0)
    return clamp(current_loyalty + change, 0, 100)


def get_pet_behavior(pet: dict, owner_pos: tuple, nearby_enemies: list) -> dict:
    """
    Determine pet behavior action based on current state.
    """
    behavior = pet.get("behavior_mode", "follow")
    behavior_def = PET_BEHAVIORS.get(behavior, PET_BEHAVIORS["follow"])
    
    pet_pos = (pet.get("position_x", 0), pet.get("position_y", 0))
    dist_to_owner = distance(pet_pos[0], pet_pos[1], owner_pos[0], owner_pos[1])
    
    # Check if pet is too far from owner
    if dist_to_owner > behavior_def["return_distance"]:
        return {"action": "return_to_owner", "target": owner_pos}
    
    # Aggressive behavior: attack nearby enemies
    if behavior in ("aggressive", "defensive") and nearby_enemies:
        target = nearby_enemies[0]
        if behavior == "defensive":
            # Only attack if enemy is threatening owner
            enemy_pos = (target.get("position_x", 0), target.get("position_y", 0))
            dist_to_owner_enemy = distance(enemy_pos[0], enemy_pos[1], owner_pos[0], owner_pos[1])
            if dist_to_owner_enemy > 10:
                return {"action": "follow", "target": owner_pos}
        
        return {"action": "attack", "target": target.get("id")}
    
    # Gather behavior: search for nodes
    if behavior == "gather":
        return {"action": "search_nodes"}
    
    # Default: follow
    if dist_to_owner > pet.get("follow_distance", 3):
        return {"action": "follow", "target": owner_pos}
    
    return {"action": "idle"}


def get_available_skills(pet_type: str, level: int) -> List[dict]:
    """Get skills available to a pet based on type and level."""
    type_data = PET_TYPES.get(pet_type, PET_TYPES["combat"])
    all_skills = type_data["skill_pool"]
    
    # Unlock skills based on level
    available = []
    for i, skill in enumerate(all_skills):
        if level >= (i + 1) * 5:
            available.append(skill)
    
    return available
