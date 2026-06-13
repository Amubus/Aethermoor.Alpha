"""
Aethermoor - Gathering Engine

Herbalism, mining, harvesting mini-game logic, yield calculation,
node respawn management.
"""

import random
from typing import Dict, List, Optional, Tuple
from utils.helpers import clamp, distance, now_utc
from config import get_config

# Gathering node types and their yields
GATHERING_YIELDS = {
    "herb": {
        "common": {"items": ["silverleaf", "peacebloom", "earthroot"], "yield_range": (1, 3)},
        "uncommon": {"items": ["mageroyal", "swiftthistle", "briarthorn"], "yield_range": (1, 2)},
        "rare": {"items": ["kingsfoil", "wildsteelbloom", "grave_moss"], "yield_range": (1, 2)},
        "epic": {"items": ["sungrass", "dreamfoil", "golden_sansam"], "yield_range": (1, 1)},
        "legendary": {"items": ["black_lotus", "heart_of_the_wild"], "yield_range": (1, 1)},
    },
    "mineral": {
        "common": {"items": ["copper_ore", "tin_ore", "stone"], "yield_range": (2, 5)},
        "uncommon": {"items": ["iron_ore", "silver_ore"], "yield_range": (1, 3)},
        "rare": {"items": ["gold_ore", "mithril_ore"], "yield_range": (1, 2)},
        "epic": {"items": ["thorium_ore", "dark_iron"], "yield_range": (1, 2)},
        "legendary": {"items": ["arcane_crystal", "truesilver"], "yield_range": (1, 1)},
    },
    "wood": {
        "common": {"items": ["oak_wood", "pine_wood"], "yield_range": (2, 4)},
        "uncommon": {"items": ["mahogany_wood", "ebony_wood"], "yield_range": (1, 3)},
        "rare": {"items": ["ironwood", "bloodwood"], "yield_range": (1, 2)},
        "epic": {"items": ["dreamwood", "voidwood"], "yield_range": (1, 1)},
        "legendary": {"items": ["worldtree_branch"], "yield_range": (1, 1)},
    },
}

# Tool quality multipliers
TOOL_QUALITY = {
    "none": 1.0,
    "crude": 1.1,
    "basic": 1.2,
    "fine": 1.35,
    "superior": 1.5,
    "masterwork": 1.75,
    "legendary": 2.0,
}


def calculate_gathering_yield(node: dict, proficiency_level: int,
                               tool_quality: str = "none") -> List[dict]:
    """
    Calculate the yield from gathering a node.
    
    Args:
        node: GatheringNode data
        proficiency_level: Character's proficiency level
        tool_quality: Quality of gathering tool
    
    Returns:
        List of {item_type, item_subtype, quantity} dicts
    """
    node_type = node.get("node_type", "herb")
    rarity = node.get("rarity", "common")
    
    yield_data = GATHERING_YIELDS.get(node_type, {}).get(rarity, {})
    if not yield_data:
        return []
    
    # Check proficiency requirement
    min_prof = node.get("min_proficiency", 0)
    if proficiency_level < min_prof:
        # Can still gather but with reduced yield
        yield_mult = 0.5
    else:
        # Bonus for exceeding requirement
        excess = proficiency_level - min_prof
        yield_mult = 1.0 + min(excess * 0.02, 0.5)  # Max +50%
    
    # Tool quality bonus
    tool_mult = TOOL_QUALITY.get(tool_quality, 1.0)
    
    # Calculate quantity
    yield_min, yield_max = yield_data["yield_range"]
    base_quantity = random.randint(yield_min, yield_max)
    quantity = max(1, int(base_quantity * yield_mult * tool_mult))
    
    # Rare find chance based on proficiency
    rare_find_chance = min(proficiency_level * 0.005, 0.15)  # Max 15%
    if random.random() < rare_find_chance:
        quantity += 1  # Bonus item
    
    return [{
        "item_type": node_type,
        "item_subtype": random.choice(yield_data["items"]),
        "quantity": quantity,
        "is_rare_find": quantity > yield_max,
    }]


def calculate_gathering_xp(node: dict, proficiency_level: int,
                            is_rare: bool = False) -> int:
    """Calculate XP gained from a gathering action."""
    base_xp = 10 + node.get("min_proficiency", 0) * 2
    
    # Diminishing returns at high levels
    level_diff = proficiency_level - node.get("min_proficiency", 0)
    if level_diff > 20:
        base_xp = max(5, base_xp // 2)
    
    if is_rare:
        base_xp *= 2
    
    return int(base_xp)


def check_gathering_success(proficiency_level: int, node_min_prof: int,
                             tool_quality: str = "none") -> Tuple[bool, str]:
    """
    Check if a gathering attempt succeeds.
    High proficiency relative to node requirement = higher success rate.
    """
    if proficiency_level >= node_min_prof:
        return True, "Success"
    
    # Chance based on how far below requirement
    deficit = node_min_prof - proficiency_level
    success_chance = max(0.1, 1.0 - deficit * 0.05)
    
    tool_mult = TOOL_QUALITY.get(tool_quality, 1.0)
    success_chance *= tool_mult
    
    if random.random() < success_chance:
        return True, "Success (below proficiency)"
    
    return False, "Failed - proficiency too low"


def manage_node_respawn(node: dict, zone_config: dict) -> dict:
    """
    Manage node respawn timing based on zone configuration.
    """
    node_type = node.get("node_type", "herb")
    respawn_key = f"{node_type}_respawn_time"
    base_respawn = zone_config.get(respawn_key, 180)
    variance = zone_config.get(f"{node_type}_respawn_variance", 30)
    
    respawn_time = base_respawn + random.randint(-variance, variance)
    node["respawn_at"] = now_utc()
    node["is_depleted"] = True
    
    return node
