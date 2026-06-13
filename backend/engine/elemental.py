"""
Aethermoor - Elemental Damage System

Defines 11 damage types, effectiveness charts per monster theme,
damage conversion system, and elemental ailment system.

Damage Types:
- Physical: slash, pierce, blunt
- Elemental: fire, cold, lightning
- Chaos: poison
- Special: holy, dark, arcane, void
"""

from typing import Dict, List, Optional, Tuple
from utils.helpers import clamp

# 11 Damage types
DAMAGE_TYPES = [
    "slash", "pierce", "blunt",  # Physical
    "fire", "cold", "lightning",  # Elemental
    "poison",  # Chaos
    "holy", "dark", "arcane", "void",  # Special
]

# Damage type categories
DAMAGE_CATEGORIES = {
    "slash": "physical",
    "pierce": "physical",
    "blunt": "physical",
    "fire": "elemental",
    "cold": "elemental",
    "lightning": "elemental",
    "poison": "chaos",
    "holy": "special",
    "dark": "special",
    "arcane": "special",
    "void": "special",
}

# Effectiveness chart: how each damage type performs against each monster theme
# Values: >1.0 = super effective, <1.0 = not very effective, 1.0 = neutral
EFFECTIVENESS_CHART = {
    "forest": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.2,
        "fire": 1.3, "cold": 1.0, "lightning": 1.0,
        "poison": 0.7, "holy": 1.0, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
    "swamp": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 1.5, "cold": 1.0, "lightning": 1.2,
        "poison": 0.5, "holy": 1.3, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
    "desert": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 0.7, "cold": 1.5, "lightning": 1.0,
        "poison": 1.0, "holy": 1.0, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
    "mountain": {
        "slash": 1.0, "pierce": 0.8, "blunt": 1.5,
        "fire": 1.0, "cold": 1.0, "lightning": 1.2,
        "poison": 1.0, "holy": 1.0, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
    "undead": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.3,
        "fire": 1.0, "cold": 1.0, "lightning": 1.0,
        "poison": 0.5, "holy": 2.0, "dark": 0.5, "arcane": 1.0, "void": 1.0,
    },
    "demonic": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 0.5, "cold": 1.2, "lightning": 1.0,
        "poison": 1.0, "holy": 2.0, "dark": 0.5, "arcane": 1.0, "void": 1.0,
    },
    "ocean": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 0.7, "cold": 1.0, "lightning": 1.5,
        "poison": 1.0, "holy": 1.0, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
    "arcane": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 1.0, "cold": 1.0, "lightning": 1.0,
        "poison": 1.0, "holy": 1.0, "dark": 1.0, "arcane": 0.5, "void": 1.5,
    },
    "void": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 1.0, "cold": 1.0, "lightning": 1.0,
        "poison": 1.0, "holy": 1.2, "dark": 1.0, "arcane": 1.5, "void": 0.5,
    },
    "labyrinth": {
        "slash": 1.0, "pierce": 1.0, "blunt": 1.0,
        "fire": 1.0, "cold": 1.0, "lightning": 1.0,
        "poison": 1.0, "holy": 1.0, "dark": 1.0, "arcane": 1.0, "void": 1.0,
    },
}

# Elemental ailments
ELEMENTAL_AILMENTS = {
    "ignite": {
        "damage_type": "fire",
        "base_damage_percent": 10,  # % of hit damage per second
        "duration": 4,
        "stacks": True,
        "max_stacks": 5,
        "description": "Burning damage over time",
    },
    "chill": {
        "damage_type": "cold",
        "slow_percent": 15,
        "duration": 2,
        "stacks": False,
        "description": "Slows movement and attack speed",
    },
    "freeze": {
        "damage_type": "cold",
        "duration": 1,
        "stacks": False,
        "description": "Completely immobilizes the target",
    },
    "shock": {
        "damage_type": "lightning",
        "damage_taken_increase": 15,
        "duration": 2,
        "stacks": False,
        "description": "Increases damage taken from all sources",
    },
    "poison": {
        "damage_type": "chaos",
        "base_damage_percent": 15,
        "duration": 5,
        "stacks": True,
        "max_stacks": 10,
        "description": "Chaos damage over time",
    },
}


def get_effectiveness(damage_type: str, monster_theme: str) -> float:
    """Get the effectiveness multiplier for a damage type against a monster theme."""
    theme_chart = EFFECTIVENESS_CHART.get(monster_theme, {})
    return theme_chart.get(damage_type, 1.0)


def calculate_elemental_damage(base_damage: float, damage_type: str,
                                monster_theme: str, resistances: Dict[str, int] = None) -> float:
    """
    Calculate final elemental damage considering effectiveness and resistances.
    """
    # Theme effectiveness
    effectiveness = get_effectiveness(damage_type, monster_theme)
    damage = base_damage * effectiveness
    
    # Resistance reduction
    if resistances and damage_type in resistances:
        res_value = resistances[damage_type]
        res_multiplier = 1.0 + (res_value / 100.0)
        damage *= res_multiplier
    
    return max(0, damage)


def convert_damage(base_damage: float, from_type: str, to_type: str,
                   conversion_percent: float) -> Tuple[float, float]:
    """
    Convert a percentage of damage from one type to another.
    
    Returns:
        Tuple of (remaining_original_damage, converted_damage)
    """
    conversion_percent = clamp(conversion_percent, 0, 100)
    converted = base_damage * (conversion_percent / 100)
    remaining = base_damage - converted
    return remaining, converted


def apply_damage_conversion(damage_sources: List[dict]) -> Dict[str, float]:
    """
    Apply damage conversion in priority order.
    Conversions are applied in this order: Physical -> Elemental -> Chaos
    
    Args:
        damage_sources: List of {damage, type, conversion_to, conversion_percent}
    
    Returns:
        Dict of damage_type -> total_damage
    """
    # Sort by conversion priority
    priority = {"physical": 0, "elemental": 1, "chaos": 2, "special": 3}
    damage_sources.sort(key=lambda x: priority.get(DAMAGE_CATEGORIES.get(x["type"], "special"), 99))
    
    final_damage = {}
    
    for source in damage_sources:
        damage = source["damage"]
        dtype = source["type"]
        
        if "conversion_to" in source and "conversion_percent" in source:
            remaining, converted = convert_damage(
                damage, dtype, source["conversion_to"], source["conversion_percent"]
            )
            final_damage[dtype] = final_damage.get(dtype, 0) + remaining
            final_damage[source["conversion_to"]] = \
                final_damage.get(source["conversion_to"], 0) + converted
        else:
            final_damage[dtype] = final_damage.get(dtype, 0) + damage
    
    return final_damage


def roll_ailment(damage_type: str, hit_damage: float, max_hp: float) -> Optional[dict]:
    """
    Roll for an elemental ailment based on damage type.
    
    Args:
        damage_type: The type of damage dealt
        hit_damage: Amount of damage dealt
        max_hp: Target's maximum HP
    
    Returns:
        Ailment dict if triggered, None otherwise
    """
    ailment_map = {
        "fire": "ignite",
        "cold": ["chill", "freeze"],
        "lightning": "shock",
        "chaos": "poison",
        "poison": "poison",
    }
    
    ailment_names = ailment_map.get(damage_type)
    if not ailment_names:
        return None
    
    if isinstance(ailment_names, str):
        ailment_names = [ailment_names]
    
    # Freeze chance based on damage percentage of target's max HP
    if "freeze" in ailment_names and hit_damage >= max_hp * 0.1:
        ailment_name = "freeze"
    elif "chill" in ailment_names:
        ailment_name = "chill"
    else:
        ailment_name = ailment_names[0]
    
    ailment_def = ELEMENTAL_AILMENTS.get(ailment_name)
    if not ailment_def:
        return None
    
    # Calculate ailment damage/duration
    if "base_damage_percent" in ailment_def:
        damage_per_sec = hit_damage * (ailment_def["base_damage_percent"] / 100)
    else:
        damage_per_sec = 0
    
    return {
        "name": ailment_name,
        "damage_type": ailment_def["damage_type"],
        "damage_per_sec": damage_per_sec,
        "duration": ailment_def["duration"],
        "slow_percent": ailment_def.get("slow_percent", 0),
        "damage_taken_increase": ailment_def.get("damage_taken_increase", 0),
    }
