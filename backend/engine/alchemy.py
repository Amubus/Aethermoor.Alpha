"""
Aethermoor - Alchemy Engine

Potion crafting, orb creation, alchemy recipes, potion effect application.
"""

import random
from typing import Dict, List, Optional, Tuple
from utils.helpers import clamp

# Potion definitions
POTIONS = {
    "minor_health_potion": {
        "name": "Minor Health Potion",
        "effect": "heal",
        "value": 50,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 1,
    },
    "health_potion": {
        "name": "Health Potion",
        "effect": "heal",
        "value": 150,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 10,
    },
    "greater_health_potion": {
        "name": "Greater Health Potion",
        "effect": "heal",
        "value": 400,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 30,
    },
    "grand_health_potion": {
        "name": "Grand Health Potion",
        "effect": "heal",
        "value": 800,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 50,
    },
    "minor_mana_potion": {
        "name": "Minor Mana Potion",
        "effect": "restore_mana",
        "value": 30,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 1,
    },
    "mana_potion": {
        "name": "Mana Potion",
        "effect": "restore_mana",
        "value": 100,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 10,
    },
    "greater_mana_potion": {
        "name": "Greater Mana Potion",
        "effect": "restore_mana",
        "value": 300,
        "duration": 0,
        "cooldown": 5,
        "required_proficiency": 30,
    },
    "quicksilver_potion": {
        "name": "Quicksilver Potion",
        "effect": "movement_speed",
        "value": 30,
        "duration": 10,
        "cooldown": 20,
        "required_proficiency": 15,
    },
    "diamond_skin_potion": {
        "name": "Diamond Skin Potion",
        "effect": "armor",
        "value": 200,
        "duration": 8,
        "cooldown": 15,
        "required_proficiency": 25,
    },
    "iron_reflexes_potion": {
        "name": "Iron Reflexes Potion",
        "effect": "evasion",
        "value": 200,
        "duration": 8,
        "cooldown": 15,
        "required_proficiency": 25,
    },
    "aquamarine_potion": {
        "name": "Aquamarine Potion",
        "effect": "cold_resistance",
        "value": 30,
        "duration": 10,
        "cooldown": 15,
        "required_proficiency": 20,
    },
    "topaz_potion": {
        "name": "Topaz Potion",
        "effect": "lightning_resistance",
        "value": 30,
        "duration": 10,
        "cooldown": 15,
        "required_proficiency": 20,
    },
    "ruby_potion": {
        "name": "Ruby Potion",
        "effect": "fire_resistance",
        "value": 30,
        "duration": 10,
        "cooldown": 15,
        "required_proficiency": 20,
    },
    "bismuth_potion": {
        "name": "Bismuth Potion",
        "effect": "all_resistances",
        "value": 15,
        "duration": 10,
        "cooldown": 15,
        "required_proficiency": 35,
    },
}

# Alchemy recipes
ALCHEMY_RECIPES = {
    "health_potion_t1": {
        "name": "Health Potion",
        "result": "health_potion",
        "result_quantity": 1,
        "ingredients": [
            {"item_type": "herb", "item_subtype": "silverleaf", "quantity": 2},
            {"item_type": "currency", "currency": "gold", "quantity": 10},
        ],
        "required_proficiency": 10,
    },
    "mana_potion_t1": {
        "name": "Mana Potion",
        "result": "mana_potion",
        "result_quantity": 1,
        "ingredients": [
            {"item_type": "herb", "item_subtype": "mageroyal", "quantity": 2},
            {"item_type": "currency", "currency": "gold", "quantity": 10},
        ],
        "required_proficiency": 10,
    },
    "quicksilver_potion": {
        "name": "Quicksilver Potion",
        "result": "quicksilver_potion",
        "result_quantity": 1,
        "ingredients": [
            {"item_type": "herb", "item_subtype": "swiftthistle", "quantity": 1},
            {"item_type": "mineral", "item_subtype": "quicksilver", "quantity": 1},
        ],
        "required_proficiency": 15,
    },
}


def craft_potion(recipe_id: str, proficiency_level: int) -> Tuple[bool, dict, str]:
    """
    Craft a potion using an alchemy recipe.
    """
    recipe = ALCHEMY_RECIPES.get(recipe_id)
    if not recipe:
        return False, {}, "Unknown recipe"
    
    if proficiency_level < recipe.get("required_proficiency", 0):
        return False, {}, f"Requires alchemy level {recipe['required_proficiency']}"
    
    # Success chance
    success_chance = min(0.5 + proficiency_level * 0.01, 0.95)
    if random.random() > success_chance:
        return False, {}, "Alchemy failed"
    
    # Bonus quantity at high proficiency
    quantity = recipe.get("result_quantity", 1)
    if proficiency_level >= recipe.get("required_proficiency", 0) + 20:
        if random.random() < 0.2:
            quantity += 1
    
    return True, {
        "item_id": recipe["result"],
        "quantity": quantity,
    }, f"Crafted {recipe['name']}"


def apply_potion(potion_id: str, character_stats: dict) -> Tuple[bool, dict, str]:
    """
    Apply a potion effect to a character.
    """
    potion = POTIONS.get(potion_id)
    if not potion:
        return False, {}, "Unknown potion"
    
    effect = potion["effect"]
    value = potion["value"]
    
    if effect == "heal":
        current_hp = character_stats.get("hp", 0)
        max_hp = character_stats.get("max_hp", 100)
        healed = min(value, max_hp - current_hp)
        return True, {"healed": healed}, f"Restored {healed} HP"
    
    elif effect == "restore_mana":
        current_mana = character_stats.get("mana", 0)
        max_mana = character_stats.get("max_mana", 50)
        restored = min(value, max_mana - current_mana)
        return True, {"restored": restored}, f"Restored {restored} Mana"
    
    elif effect in ("movement_speed", "armor", "evasion",
                     "fire_resistance", "cold_resistance", "lightning_resistance",
                     "all_resistances"):
        return True, {
            "buff": effect,
            "value": value,
            "duration": potion["duration"],
            "cooldown": potion["cooldown"],
        }, f"Applied {potion['name']}"
    
    return False, {}, "Unknown potion effect"
