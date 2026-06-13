"""
Aethermoor - Item Generation Engine

Generates items with UUIDs, rarity rolls, mods, sockets, links,
unique items, corruption, and crafting locks.

Item Generation Pipeline:
1. Select base type from template
2. Roll rarity (normal/magic/rare/unique)
3. Generate mods based on rarity and item level
4. Generate sockets and links
5. Apply implicit mods
6. Apply corruption (if applicable)
"""

import random
import json
from typing import Dict, List, Optional, Tuple
from utils.helpers import generate_uuid, clamp, weighted_random
from config import get_config

# Rarity tiers and their weights
RARITY_TIERS = {
    "normal": {"weight": 50, "mod_count": 0, "color": "white"},
    "magic": {"weight": 35, "mod_count": 2, "color": "blue"},
    "rare": {"weight": 13, "mod_count": 6, "color": "yellow"},
    "unique": {"weight": 2, "mod_count": 8, "color": "orange"},
}

# Mod tiers (T1 = best, T6 = worst)
MOD_TIERS = {
    "T1": {"weight": 1, "roll_range": (0.9, 1.0)},
    "T2": {"weight": 3, "roll_range": (0.75, 0.9)},
    "T3": {"weight": 8, "roll_range": (0.6, 0.75)},
    "T4": {"weight": 15, "roll_range": (0.45, 0.6)},
    "T5": {"weight": 25, "roll_range": (0.3, 0.45)},
    "T6": {"weight": 48, "roll_range": (0.15, 0.3)},
}

# Mod categories
MOD_CATEGORIES = {
    "attack": ["physical_damage", "attack_speed", "accuracy", "critical_strike_chance"],
    "skill": ["spell_damage", "cast_speed", "mana_cost", "cooldown_recovery"],
    "utility": ["movement_speed", "life_leech", "mana_leech", "item_rarity"],
    "defense": ["armor", "evasion", "energy_shield", "block_chance", "resistances"],
}

# Explicit mod definitions
EXPLICIT_MODS = {
    "physical_damage": {
        "category": "attack",
        "tiers": {
            "T1": {"min": 80, "max": 100, "label": "of the Cataclysm"},
            "T2": {"min": 60, "max": 79, "label": "of the Apocalypse"},
            "T3": {"min": 45, "max": 59, "label": "of Destruction"},
            "T4": {"min": 30, "max": 44, "label": "of Ruin"},
            "T5": {"min": 18, "max": 29, "label": "of the Bear"},
            "T6": {"min": 8, "max": 17, "label": "of the Wolf"},
        },
        "applicable_to": ["weapon"],
    },
    "attack_speed": {
        "category": "attack",
        "tiers": {
            "T1": {"min": 15, "max": 20, "label": "of Mastery"},
            "T2": {"min": 11, "max": 14, "label": "of Expertise"},
            "T3": {"min": 8, "max": 10, "label": "of Skill"},
            "T4": {"min": 5, "max": 7, "label": "of Ability"},
            "T5": {"min": 3, "max": 4, "label": "of Aptitude"},
            "T6": {"min": 1, "max": 2, "label": "of Talent"},
        },
        "applicable_to": ["weapon"],
    },
    "spell_damage": {
        "category": "skill",
        "tiers": {
            "T1": {"min": 30, "max": 40, "label": "of the Storm"},
            "T2": {"min": 22, "max": 29, "label": "of the Tempest"},
            "T3": {"min": 15, "max": 21, "label": "of the Gale"},
            "T4": {"min": 10, "max": 14, "label": "of the Wind"},
            "T5": {"min": 6, "max": 9, "label": "of the Breeze"},
            "T6": {"min": 3, "max": 5, "label": "of the Zephyr"},
        },
        "applicable_to": ["weapon", "offhand"],
    },
    "armor": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 200, "max": 300, "label": "of the Fortress"},
            "T2": {"min": 140, "max": 199, "label": "of the Bastion"},
            "T3": {"min": 90, "max": 139, "label": "of the Wall"},
            "T4": {"min": 55, "max": 89, "label": "of the Guard"},
            "T5": {"min": 30, "max": 54, "label": "of the Sentinel"},
            "T6": {"min": 12, "max": 29, "label": "of the Ward"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet"],
    },
    "evasion": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 200, "max": 300, "label": "of the Phantom"},
            "T2": {"min": 140, "max": 199, "label": "of the Wraith"},
            "T3": {"min": 90, "max": 139, "label": "of the Spectre"},
            "T4": {"min": 55, "max": 89, "label": "of the Shade"},
            "T5": {"min": 30, "max": 54, "label": "of the Shadow"},
            "T6": {"min": 12, "max": 29, "label": "of the Mist"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet"],
    },
    "life": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 70, "max": 89, "label": "of the Colossus"},
            "T2": {"min": 55, "max": 69, "label": "of the Titan"},
            "T3": {"min": 40, "max": 54, "label": "of the Golem"},
            "T4": {"min": 30, "max": 39, "label": "of the Ox"},
            "T5": {"min": 20, "max": 29, "label": "of the Lion"},
            "T6": {"min": 10, "max": 19, "label": "of the Boar"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet", "amulet", "ring", "belt"],
    },
    "fire_resistance": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 30, "max": 35, "label": "of the Salamander"},
            "T2": {"min": 25, "max": 29, "label": "of the Drake"},
            "T3": {"min": 20, "max": 24, "label": "of the Wyrm"},
            "T4": {"min": 15, "max": 19, "label": "of the Phoenix"},
            "T5": {"min": 10, "max": 14, "label": "of the Ember"},
            "T6": {"min": 5, "max": 9, "label": "of the Flame"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet", "amulet", "ring", "shield"],
    },
    "cold_resistance": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 30, "max": 35, "label": "of the Yeti"},
            "T2": {"min": 25, "max": 29, "label": "of the Walrus"},
            "T3": {"min": 20, "max": 24, "label": "of the Penguin"},
            "T4": {"min": 15, "max": 19, "label": "of the Ice"},
            "T5": {"min": 10, "max": 14, "label": "of the Frost"},
            "T6": {"min": 5, "max": 9, "label": "of the Snow"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet", "amulet", "ring", "shield"],
    },
    "lightning_resistance": {
        "category": "defense",
        "tiers": {
            "T1": {"min": 30, "max": 35, "label": "of the Lightning"},
            "T2": {"min": 25, "max": 29, "label": "of the Thunder"},
            "T3": {"min": 20, "max": 24, "label": "of the Storm"},
            "T4": {"min": 15, "max": 19, "label": "of the Cloud"},
            "T5": {"min": 10, "max": 14, "label": "of the Spark"},
            "T6": {"min": 5, "max": 9, "label": "of the Static"},
        },
        "applicable_to": ["body", "gloves", "boots", "helmet", "amulet", "ring", "shield"],
    },
}

# Unique item definitions
UNIQUE_ITEMS = {
    "sword_of_aethermoor": {
        "name": "Sword of Aethermoor",
        "base_type": "longsword",
        "implicit": {"physical_damage_percent": 20},
        "explicit": [
            {"mod": "physical_damage", "tier": "T1", "value": 95},
            {"mod": "attack_speed", "tier": "T1", "value": 18},
            {"mod": "life", "tier": "T2", "value": 60},
        ],
        "flavor_text": "The blade that forged the realm.",
    },
    "shadow_veil": {
        "name": "Shadow Veil",
        "base_type": "hood",
        "implicit": {"evasion_percent": 15},
        "explicit": [
            {"mod": "evasion", "tier": "T1", "value": 250},
            {"mod": "life", "tier": "T2", "value": 55},
            {"mod": "fire_resistance", "tier": "T3", "value": 22},
        ],
        "flavor_text": "Woven from the darkness between stars.",
    },
    "heart_of_the_void": {
        "name": "Heart of the Void",
        "base_type": "amulet",
        "implicit": {"all_resistances": 10},
        "explicit": [
            {"mod": "life", "tier": "T1", "value": 80},
            {"mod": "spell_damage", "tier": "T1", "value": 35},
            {"mod": "mana_leech", "tier": "T2", "value": 15},
        ],
        "flavor_text": "Contains a fragment of the void itself.",
    },
}


def roll_rarity(item_level: int, zone_quality_shift: int = 0) -> str:
    """
    Roll item rarity based on item level and zone modifiers.
    Higher item levels and quality shifts increase rarity chances.
    """
    weights = {
        "normal": RARITY_TIERS["normal"]["weight"],
        "magic": RARITY_TIERS["magic"]["weight"],
        "rare": RARITY_TIERS["rare"]["weight"],
        "unique": RARITY_TIERS["unique"]["weight"],
    }
    
    # Increase rare/unique chance at higher item levels
    if item_level >= 60:
        weights["rare"] += 5
        weights["unique"] += 1
    if item_level >= 80:
        weights["rare"] += 5
        weights["unique"] += 2
    
    # Apply zone quality shift
    if zone_quality_shift > 0:
        weights["rare"] += zone_quality_shift * 3
        weights["unique"] += zone_quality_shift
    
    return weighted_random(list(weights.items()))


def roll_mod_tier(item_level: int) -> str:
    """
    Roll a mod tier based on item level.
    Higher item levels can roll higher-tier mods.
    """
    # Filter tiers available at this item level
    available = []
    for tier, info in MOD_TIERS.items():
        tier_num = int(tier[1])
        if item_level >= (7 - tier_num) * 12:  # T1 needs ilvl 72+, T6 needs ilvl 1+
            available.append((tier, info["weight"]))
    
    if not available:
        return "T6"
    
    return weighted_random(available)


def generate_mods(rarity: str, item_level: int, item_type: str) -> List[dict]:
    """
    Generate explicit mods for an item based on rarity and item level.
    """
    if rarity == "normal":
        return []
    
    mod_count = RARITY_TIERS[rarity]["mod_count"]
    if rarity == "unique":
        mod_count = 8
    
    mods = []
    used_mods = set()
    
    # Get applicable mods for this item type
    applicable = []
    for mod_id, mod_data in EXPLICIT_MODS.items():
        if item_type in mod_data.get("applicable_to", []):
            applicable.append(mod_id)
    
    if not applicable:
        return []
    
    for _ in range(mod_count):
        # Pick a random applicable mod
        mod_id = random.choice([m for m in applicable if m not in used_mods])
        if not mod_id:
            break
        
        tier = roll_mod_tier(item_level)
        mod_data = EXPLICIT_MODS[mod_id]["tiers"][tier]
        value = random.randint(mod_data["min"], mod_data["max"])
        
        mods.append({
            "mod": mod_id,
            "tier": tier,
            "value": value,
            "label": mod_data["label"],
        })
        used_mods.add(mod_id)
    
    return mods


def generate_sockets(item_type: str, item_level: int) -> Tuple[List[int], List[Tuple[int, int]]]:
    """
    Generate socket count and link groups for an item.
    
    Returns:
        Tuple of (socket_colors, link_groups)
        socket_colors: list of socket colors (0=red, 1=green, 2=blue)
        link_groups: list of (socket_a, socket_b) pairs that are linked
    """
    max_sockets = 6 if item_type in ["body"] else 4 if item_type in ["weapon", "offhand"] else 1
    
    if item_level < 20:
        max_sockets = min(max_sockets, 2)
    elif item_level < 40:
        max_sockets = min(max_sockets, 3)
    elif item_level < 60:
        max_sockets = min(max_sockets, 4)
    
    num_sockets = random.randint(0, max_sockets)
    
    # Socket colors based on stat requirements
    colors = []
    for _ in range(num_sockets):
        colors.append(random.randint(0, 2))
    
    # Generate links (adjacent sockets have a chance to link)
    links = []
    for i in range(len(colors) - 1):
        if random.random() < 0.3:  # 30% chance per adjacent pair
            links.append((i, i + 1))
    
    return colors, links


def generate_item(base_type: str, item_level: int, forced_rarity: str = None,
                  zone_quality_shift: int = 0, corrupted: bool = False) -> dict:
    """
    Generate a complete item with all properties.
    
    This is the main item generation function used by the drop system,
    vendor inventory, and crafting.
    
    Args:
        base_type: The base item type (e.g., "longsword", "plate_chest")
        item_level: The level of the item (affects mod tiers)
        forced_rarity: Force a specific rarity (for uniques, quest rewards)
        zone_quality_shift: Zone modifier for rarity
        corrupted: Whether the item is corrupted
    
    Returns:
        Complete item data dict
    """
    # Determine rarity
    if forced_rarity:
        rarity = forced_rarity
    else:
        rarity = roll_rarity(item_level, zone_quality_shift)
    
    # Generate mods
    explicit_mods = generate_mods(rarity, item_level, base_type)
    
    # Generate sockets
    sockets, linked_groups = generate_sockets(base_type, item_level)
    
    # Generate implicit mod (rare chance)
    implicit_mods = []
    if rarity in ("rare", "unique") and random.random() < 0.3:
        implicit_mods.append({
            "mod": random.choice(["physical_damage_percent", "evasion_percent", "all_resistances"]),
            "value": random.randint(5, 15),
        })
    
    # Generate item name
    if rarity == "unique":
        # Check if this is a predefined unique
        unique_key = None
        for key, udata in UNIQUE_ITEMS.items():
            if udata["base_type"] == base_type:
                unique_key = key
                break
        
        if unique_key:
            name = UNIQUE_ITEMS[unique_key]["name"]
            if UNIQUE_ITEMS[unique_key].get("explicit"):
                explicit_mods = [
                    {**m, "value": m["value"]}
                    for m in UNIQUE_ITEMS[unique_key]["explicit"]
                ]
        else:
            prefixes = ["Ancient", "Elder", "Void", "Ethereal", "Primal"]
            suffixes = ["of Power", "of Ruin", "of the Abyss", "of Eternity"]
            name = f"{random.choice(prefixes)} {base_type.replace('_', ' ').title()} {random.choice(suffixes)}"
    elif rarity == "rare":
        prefixes = ["Bramble", "Grim", "Viper", "Storm", "Iron", "Blood", "Shadow"]
        suffixes = ["Grip", "Guard", "Howl", "Song", "Ward", "Touch", "Call"]
        name = f"{random.choice(prefixes)} {base_type.replace('_', ' ').title()} {random.choice(suffixes)}"
    elif rarity == "magic":
        mod_labels = [m["label"] for m in explicit_mods]
        if mod_labels:
            name = f"{base_type.replace('_', ' ').title()} {mod_labels[0]}"
        else:
            name = f"{base_type.replace('_', ' ').title()}"
    else:
        name = base_type.replace("_", " ").title()
    
    item = {
        "uuid": generate_uuid(),
        "template_id": base_type,
        "rarity": rarity,
        "item_level": item_level,
        "name": name,
        "implicit_mods": implicit_mods,
        "explicit_mods": explicit_mods,
        "crafted_mods": [],
        "enchant_mods": [],
        "sockets": sockets,
        "linked_groups": linked_groups,
        "jewels": [],
        "quality": 0,
        "corrupted": corrupted,
        "locked_mod_category": None,
        "trade_locked": False,
        "identification_status": "identified" if rarity != "magic" else random.choice(["identified", "unidentified"]),
        "durability": 100,
        "max_durability": 100,
    }
    
    return item


def calculate_item_value(item: dict) -> int:
    """
    Estimate the market value of an item in gold.
    Used for vendor pricing, filter display, and loot beam thresholds.
    """
    base_value = item["item_level"] * 10
    
    rarity_multiplier = {
        "normal": 1.0,
        "magic": 2.5,
        "rare": 8.0,
        "unique": 25.0,
    }
    base_value *= rarity_multiplier.get(item["rarity"], 1.0)
    
    # Mod value
    mod_value = 0
    for mod in item.get("explicit_mods", []):
        tier_num = int(mod.get("tier", "T6")[1])
        mod_value += (7 - tier_num) * 50 * (mod.get("value", 0) / 100)
    
    base_value += mod_value
    
    # Quality bonus
    base_value *= (1 + item.get("quality", 0) / 200)
    
    # Corruption bonus
    if item.get("corrupted"):
        base_value *= 1.5
    
    return int(base_value)
