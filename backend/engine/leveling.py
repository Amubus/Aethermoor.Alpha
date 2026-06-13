"""
Aethermoor - Leveling Engine

Zone progression, XP scaling, level requirements,
area access control, out-of-level-area debuff system.
"""

from typing import Dict, List, Optional, Tuple
from utils.helpers import calculate_xp_for_level, calculate_total_xp_to_level, clamp, distance
from config import get_config

# Zone level requirements and access control
ZONE_ACCESS = {
    "tutorial": {"min_level": 1, "max_level": 5, "debuff_outside": False},
    "forest_1": {"min_level": 1, "max_level": 10, "debuff_outside": True},
    "forest_2": {"min_level": 5, "max_level": 15, "debuff_outside": True},
    "forest_boss": {"min_level": 8, "max_level": 12, "debuff_outside": False},
    "swamp_1": {"min_level": 10, "max_level": 20, "debuff_outside": True},
    "swamp_2": {"min_level": 15, "max_level": 25, "debuff_outside": True},
    "swamp_village": {"min_level": 10, "max_level": 20, "debuff_outside": False},
    "swamp_boss": {"min_level": 18, "max_level": 22, "debuff_outside": False},
    "desert_1": {"min_level": 20, "max_level": 35, "debuff_outside": True},
    "desert_2": {"min_level": 25, "max_level": 40, "debuff_outside": True},
    "desert_ruins": {"min_level": 30, "max_level": 40, "debuff_outside": False},
    "desert_boss": {"min_level": 35, "max_level": 40, "debuff_outside": False},
    "mountain_1": {"min_level": 35, "max_level": 50, "debuff_outside": True},
    "mountain_2": {"min_level": 40, "max_level": 55, "debuff_outside": True},
    "mountain_boss": {"min_level": 50, "max_level": 55, "debuff_outside": False},
    "undead_1": {"min_level": 50, "max_level": 65, "debuff_outside": True},
    "undead_2": {"min_level": 55, "max_level": 70, "debuff_outside": True},
    "undead_boss": {"min_level": 65, "max_level": 70, "debuff_outside": False},
    "demonic_1": {"min_level": 65, "max_level": 80, "debuff_outside": True},
    "demonic_2": {"min_level": 70, "max_level": 85, "debuff_outside": True},
    "demonic_boss": {"min_level": 80, "max_level": 85, "debuff_outside": False},
    "void_1": {"min_level": 80, "max_level": 90, "debuff_outside": True},
    "void_boss": {"min_level": 90, "max_level": 95, "debuff_outside": False},
    "labyrinth": {"min_level": 50, "max_level": 100, "debuff_outside": False},
    "town": {"min_level": 1, "max_level": 100, "debuff_outside": False},
}

# Out-of-level-area debuff
OUT_OF_LEVEL_DEBUFF = {
    "too_low": {
        "name": "Overwhelmed",
        "description": "This area is too dangerous for you.",
        "effects": {
            "damage_taken_multiplier": 2.0,
            "damage_dealt_multiplier": 0.5,
            "xp_multiplier": 0.0,
        },
    },
    "too_high": {
        "name": "Underwhelmed",
        "description": "This area is too easy for you.",
        "effects": {
            "xp_multiplier": 0.1,
            "loot_multiplier": 0.25,
        },
    },
}


def check_zone_access(zone_id: str, character_level: int) -> Tuple[bool, str]:
    """
    Check if a character can access a zone.
    
    Returns:
        Tuple of (can_access, message)
    """
    zone = ZONE_ACCESS.get(zone_id)
    if not zone:
        return False, f"Unknown zone: {zone_id}"
    
    if character_level < zone["min_level"]:
        return False, f"Zone requires level {zone['min_level']}"
    
    return True, "Access granted"


def get_zone_debuff(zone_id: str, character_level: int) -> Optional[dict]:
    """
    Get the debuff applied when a character is in an out-of-level zone.
    Returns None if no debuff applies.
    """
    zone = ZONE_ACCESS.get(zone_id)
    if not zone:
        return None
    
    if not zone.get("debuff_outside", False):
        return None
    
    if character_level < zone["min_level"]:
        return OUT_OF_LEVEL_DEBUFF["too_low"]
    
    if character_level > zone["max_level"]:
        return OUT_OF_LEVEL_DEBUFF["too_high"]
    
    return None


def calculate_level_progress(character_level: int, current_xp: int) -> dict:
    """
    Calculate level progress information.
    """
    config = get_config()
    xp_for_current = calculate_xp_for_level(character_level, config.XP_BASE, config.XP_EXPONENT)
    xp_for_next = calculate_xp_for_level(character_level + 1, config.XP_BASE, config.XP_EXPONENT)
    total_xp = calculate_total_xp_to_level(character_level, config.XP_BASE, config.XP_EXPONENT) + current_xp
    
    progress = current_xp / xp_for_next if xp_for_next > 0 else 0
    
    return {
        "level": character_level,
        "current_xp": current_xp,
        "xp_for_next_level": xp_for_next,
        "total_xp": total_xp,
        "progress_percent": round(progress * 100, 1),
        "level_cap": config.LEVEL_CAP,
    }


def get_recommended_zones(character_level: int) -> List[str]:
    """Get zones that are appropriate for the character's level."""
    recommended = []
    for zone_id, zone_data in ZONE_ACCESS.items():
        if zone_data["min_level"] <= character_level <= zone_data["max_level"]:
            recommended.append(zone_id)
    return recommended


def get_zone_level_range(zone_id: str) -> Optional[dict]:
    """Get the level range for a zone."""
    zone = ZONE_ACCESS.get(zone_id)
    if not zone:
        return None
    return {
        "zone_id": zone_id,
        "min_level": zone["min_level"],
        "max_level": zone["max_level"],
        "debuff_outside": zone.get("debuff_outside", False),
    }
