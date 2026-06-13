"""
Aethermoor - Cooking Engine

Recipe resolution, food buff application, cooking station logic,
buff duration management.
"""

import random
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timezone, timedelta
from utils.helpers import now_utc, clamp

# Food buff definitions
FOOD_BUFFS = {
    "grilled_salmon": {
        "name": "Well Fed (Salmon)",
        "effects": [{"stat": "strength", "value": 15, "duration": 1800}],
        "description": "+15 Strength for 30 minutes",
    },
    "roasted_boar": {
        "name": "Well Fed (Boar)",
        "effects": [{"stat": "life", "value": 50, "duration": 1800}],
        "description": "+50 Life for 30 minutes",
    },
    "herb_stew": {
        "name": "Well Fed (Stew)",
        "effects": [
            {"stat": "life_regen", "value": 10, "duration": 1800},
            {"stat": "mana_regen", "value": 5, "duration": 1800},
        ],
        "description": "+10 Life Regen, +5 Mana Regen for 30 minutes",
    },
    "spiced_meat": {
        "name": "Well Fed (Spiced)",
        "effects": [{"stat": "attack_speed", "value": 8, "duration": 1800}],
        "description": "+8% Attack Speed for 30 minutes",
    },
    "sweet_bread": {
        "name": "Well Fed (Sweet)",
        "effects": [{"stat": "xp_multiplier", "value": 5, "duration": 1800}],
        "description": "+5% XP Gain for 30 minutes",
    },
    "feast": {
        "name": "Feast",
        "effects": [
            {"stat": "strength", "value": 10, "duration": 3600},
            {"stat": "dexterity", "value": 10, "duration": 3600},
            {"stat": "intelligence", "value": 10, "duration": 3600},
            {"stat": "life", "value": 30, "duration": 3600},
        ],
        "description": "+10 All Stats, +30 Life for 60 minutes",
    },
}


def resolve_recipe(recipe_id: str, ingredients: List[dict],
                    proficiency_level: int) -> Tuple[bool, dict, str]:
    """
    Resolve a cooking recipe attempt.
    
    Args:
        recipe_id: Recipe identifier
        ingredients: List of provided ingredients
        proficiency_level: Character's cooking proficiency
    
    Returns:
        Tuple of (success, result, message)
    """
    recipe = COOKING_RECIPES.get(recipe_id)
    if not recipe:
        return False, {}, "Unknown recipe"
    
    # Check proficiency requirement
    if proficiency_level < recipe.get("required_proficiency", 0):
        return False, {}, f"Requires cooking level {recipe['required_proficiency']}"
    
    # Check ingredients
    required = recipe.get("ingredients", [])
    if len(ingredients) < len(required):
        return False, {}, "Missing ingredients"
    
    # Success chance based on proficiency
    base_chance = recipe.get("success_chance", 1.0)
    prof_bonus = min(proficiency_level * 0.005, 0.2)
    success_chance = min(base_chance + prof_bonus, 1.0)
    
    if random.random() > success_chance:
        return False, {}, "Cooking failed"
    
    # Determine result quality
    quality = "normal"
    if proficiency_level >= recipe.get("required_proficiency", 0) + 20:
        if random.random() < 0.15:
            quality = "perfect"
    
    result = {
        "item_id": recipe["result_item"],
        "quantity": recipe.get("result_quantity", 1),
        "quality": quality,
        "buff": recipe.get("buff_effect", []),
    }
    
    return True, result, f"Successfully cooked {recipe['name']}"


def apply_food_buff(character_id: int, buff_name: str,
                     active_buffs: Dict[str, dict]) -> Dict[str, dict]:
    """
    Apply a food buff to a character.
    Food buffs replace each other (only one food buff at a time).
    """
    buff_def = FOOD_BUFFS.get(buff_name)
    if not buff_def:
        return active_buffs
    
    # Remove existing food buff
    active_buffs = {k: v for k, v in active_buffs.items() if not k.startswith("food_")}
    
    # Apply new food buff
    now = now_utc()
    for effect in buff_def["effects"]:
        buff_key = f"food_{effect['stat']}"
        active_buffs[buff_key] = {
            "stat": effect["stat"],
            "value": effect["value"],
            "expires_at": (now + timedelta(seconds=effect["duration"])).isoformat(),
            "source": buff_name,
        }
    
    return active_buffs


def get_active_food_buffs(active_buffs: Dict[str, dict]) -> List[dict]:
    """Get currently active food buffs."""
    now = now_utc()
    active = []
    
    for key, buff in list(active_buffs.items()):
        if not key.startswith("food_"):
            continue
        
        expires_at = datetime.fromisoformat(buff["expires_at"])
        if now >= expires_at:
            del active_buffs[key]
        else:
            active.append({
                "stat": buff["stat"],
                "value": buff["value"],
                "source": buff["source"],
                "remaining_seconds": (expires_at - now).total_seconds(),
            })
    
    return active


# Built-in cooking recipes
COOKING_RECIPES = {
    "grilled_salmon": {
        "name": "Grilled Salmon",
        "ingredients": [{"item_type": "fish", "item_subtype": "salmon", "quantity": 1}],
        "result_item": "grilled_salmon",
        "result_quantity": 1,
        "required_proficiency": 1,
        "success_chance": 0.95,
        "buff_effect": FOOD_BUFFS["grilled_salmon"]["effects"],
    },
    "roasted_boar": {
        "name": "Roasted Boar",
        "ingredients": [{"item_type": "meat", "item_subtype": "boar_meat", "quantity": 1}],
        "result_item": "roasted_boar",
        "result_quantity": 1,
        "required_proficiency": 5,
        "success_chance": 0.90,
        "buff_effect": FOOD_BUFFS["roasted_boar"]["effects"],
    },
    "herb_stew": {
        "name": "Herb Stew",
        "ingredients": [
            {"item_type": "herb", "item_subtype": "any", "quantity": 2},
            {"item_type": "meat", "item_subtype": "any", "quantity": 1},
        ],
        "result_item": "herb_stew",
        "result_quantity": 1,
        "required_proficiency": 10,
        "success_chance": 0.85,
        "buff_effect": FOOD_BUFFS["herb_stew"]["effects"],
    },
    "feast": {
        "name": "Grand Feast",
        "ingredients": [
            {"item_type": "fish", "item_subtype": "salmon", "quantity": 2},
            {"item_type": "meat", "item_subtype": "boar_meat", "quantity": 2},
            {"item_type": "herb", "item_subtype": "any", "quantity": 3},
        ],
        "result_item": "feast",
        "result_quantity": 4,
        "required_proficiency": 50,
        "success_chance": 0.75,
        "buff_effect": FOOD_BUFFS["feast"]["effects"],
    },
}
