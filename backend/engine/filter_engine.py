"""
Aethermoor - Item Filter Engine

Item filter evaluation, filter presets, filter import/export,
market value integration, auto-pickup logic.
"""

from typing import Dict, List, Optional, Any
from utils.helpers import clamp

# Filter preset definitions
FILTER_PRESETS = {
    "strict": {
        "name": "Strict",
        "description": "Only show valuable items. Hide everything else.",
        "rules": [
            {"rarity": "unique", "action": "show", "style": "orange", "sound": "legendary"},
            {"rarity": "rare", "min_item_level": 60, "action": "show", "style": "yellow", "sound": "rare"},
            {"rarity": "rare", "min_item_level": 40, "action": "show", "style": "yellow"},
            {"type": "currency", "action": "show", "style": "brown", "sound": "currency"},
            {"type": "divination_card", "action": "show", "style": "white", "sound": "card"},
            {"rarity": "magic", "min_item_level": 50, "action": "show", "style": "blue"},
            {"action": "hide"},
        ],
    },
    "normal": {
        "name": "Normal",
        "description": "Show most useful items. Hide low-value items.",
        "rules": [
            {"rarity": "unique", "action": "show", "style": "orange", "sound": "legendary"},
            {"rarity": "rare", "action": "show", "style": "yellow", "sound": "rare"},
            {"rarity": "magic", "action": "show", "style": "blue"},
            {"type": "currency", "action": "show", "style": "brown", "sound": "currency"},
            {"type": "divination_card", "action": "show", "style": "white"},
            {"type": "quest_item", "action": "show", "style": "gold", "sound": "quest"},
            {"rarity": "normal", "min_item_level": 20, "action": "show", "style": "white"},
            {"action": "hide"},
        ],
    },
    "loose": {
        "name": "Loose",
        "description": "Show almost everything. Good for leveling.",
        "rules": [
            {"rarity": "unique", "action": "show", "style": "orange", "sound": "legendary"},
            {"rarity": "rare", "action": "show", "style": "yellow", "sound": "rare"},
            {"rarity": "magic", "action": "show", "style": "blue"},
            {"rarity": "normal", "action": "show", "style": "white"},
            {"type": "currency", "action": "show", "style": "brown", "sound": "currency"},
            {"type": "divination_card", "action": "show", "style": "white"},
            {"type": "quest_item", "action": "show", "style": "gold", "sound": "quest"},
            {"type": "consumable", "action": "show", "style": "white"},
        ],
    },
}

# Auto-pickup rules
AUTO_PICKUP_DEFAULTS = {
    "gold": True,
    "currency": True,
    "unique": True,
    "rare": False,
    "magic": False,
    "normal": False,
    "quest_item": True,
    "divination_card": True,
    "consumable": True,
}


def evaluate_item_filter(item: dict, filter_rules: List[dict]) -> dict:
    """
    Evaluate an item against filter rules.
    Returns the first matching rule's action.
    """
    for rule in filter_rules:
        if _matches_rule(item, rule):
            return {
                "action": rule.get("action", "show"),
                "style": rule.get("style", "white"),
                "sound": rule.get("sound", None),
                "beam": rule.get("beam", False),
            }
    
    return {"action": "show", "style": "white", "sound": None, "beam": False}


def _matches_rule(item: dict, rule: dict) -> bool:
    """Check if an item matches a filter rule."""
    # Check rarity
    if "rarity" in rule and item.get("rarity") != rule["rarity"]:
        return False
    
    # Check item type
    if "type" in rule:
        item_type = _determine_item_type(item)
        if item_type != rule["type"]:
            return False
    
    # Check item level
    if "min_item_level" in rule:
        if item.get("item_level", 0) < rule["min_item_level"]:
            return False
    
    # Check max item level
    if "max_item_level" in rule:
        if item.get("item_level", 0) > rule["max_item_level"]:
            return False
    
    # Check specific mods
    if "has_mod" in rule:
        item_mods = [m["mod"] for m in item.get("explicit_mods", [])]
        if rule["has_mod"] not in item_mods:
            return False
    
    # Check base type
    if "base_type" in rule:
        if item.get("template_id") != rule["base_type"]:
            return False
    
    # Check corruption
    if "corrupted" in rule:
        if item.get("corrupted", False) != rule["corrupted"]:
            return False
    
    # Check linked sockets
    if "min_links" in rule:
        links = len(item.get("linked_groups", []))
        if links < rule["min_links"]:
            return False
    
    return True


def _determine_item_type(item: dict) -> str:
    """Determine the general type of an item."""
    template = item.get("template_id", "")
    
    currency_types = ["chaos_orb", "exalted_orb", "divine_orb", "alteration_orb",
                      "alchemy_orb", "scouring_orb", "fusing_orb", "blessed_orb",
                      "vaal_orb", "regret_orb", "gemcutter_prism"]
    
    if template in currency_types:
        return "currency"
    if "divination" in template:
        return "divination_card"
    if "quest" in template:
        return "quest_item"
    if "potion" in template or "scroll" in template:
        return "consumable"
    
    return "equipment"


def should_auto_pickup(item: dict, auto_pickup_rules: dict = None) -> bool:
    """Determine if an item should be auto-picked up."""
    if auto_pickup_rules is None:
        auto_pickup_rules = AUTO_PICKUP_DEFAULTS
    
    # Gold is always auto-pickup
    if item.get("template_id") == "gold":
        return True
    
    # Currency is always auto-pickup
    if _determine_item_type(item) == "currency":
        return auto_pickup_rules.get("currency", True)
    
    # Check by rarity
    rarity = item.get("rarity", "normal")
    return auto_pickup_rules.get(rarity, False)


def export_filter(filter_data: dict) -> str:
    """Export a filter as a text string for sharing."""
    import json
    return json.dumps(filter_data, indent=2)


def import_filter(filter_string: str) -> Optional[dict]:
    """Import a filter from a text string."""
    import json
    try:
        return json.loads(filter_string)
    except json.JSONDecodeError:
        return None


def get_preset_filter(preset_name: str) -> Optional[dict]:
    """Get a predefined filter preset."""
    return FILTER_PRESETS.get(preset_name)
