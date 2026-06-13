"""
Aethermoor - Crafting Engine

Orb system, essence system, crafting bench, mod locking,
enchanting, corruption, quality, and gem cutting.
"""

import random
from typing import Dict, List, Optional, Tuple
from utils.helpers import clamp, generate_uuid

# Orb definitions
ORBS = {
    "alteration_orb": {
        "name": "Orb of Alteration",
        "action": "reroll_magic",
        "description": "Rerolls explicit mods on a magic item.",
        "applicable_rarities": ["magic"],
    },
    "alchemy_orb": {
        "name": "Orb of Alchemy",
        "action": "upgrade_to_rare",
        "description": "Upgrades a normal item to rare with random mods.",
        "applicable_rarities": ["normal"],
    },
    "scouring_orb": {
        "name": "Orb of Scouring",
        "action": "return_to_normal",
        "description": "Returns an item to normal rarity, removing all mods.",
        "applicable_rarities": ["magic", "rare", "unique"],
    },
    "fusing_orb": {
        "name": "Orb of Fusing",
        "action": "reroll_links",
        "description": "Randomizes socket links on an item.",
        "applicable_rarities": ["normal", "magic", "rare", "unique"],
    },
    "chaos_orb": {
        "name": "Chaos Orb",
        "action": "reroll_rare",
        "description": "Rerolls all explicit mods on a rare item.",
        "applicable_rarities": ["rare"],
    },
    "exalted_orb": {
        "name": "Exalted Orb",
        "action": "add_mod",
        "description": "Adds a new random explicit mod to a rare item.",
        "applicable_rarities": ["rare"],
        "max_mods": 6,
    },
    "blessed_orb": {
        "name": "Blessed Orb",
        "action": "reroll_implicit",
        "description": "Rerolls the numeric values of implicit mods.",
        "applicable_rarities": ["normal", "magic", "rare", "unique"],
    },
    "divine_orb": {
        "name": "Divine Orb",
        "action": "reroll_mod_values",
        "description": "Rerolls the numeric values of explicit mods.",
        "applicable_rarities": ["magic", "rare", "unique"],
    },
    "vaal_orb": {
        "name": "Vaal Orb",
        "action": "corrupt",
        "description": "Corrupts an item with unpredictable results.",
        "applicable_rarities": ["normal", "magic", "rare", "unique"],
        "can_destroy": True,
    },
    "regret_orb": {
        "name": "Orb of Regret",
        "action": "refund_passive",
        "description": "Grants a passive skill point refund.",
        "applicable_rarities": [],
    },
    "gemcutter_prism": {
        "name": "Gemcutter's Prism",
        "action": "increase_quality",
        "description": "Increases the quality of a skill gem by up to 20%.",
        "applicable_rarities": [],
    },
}

# Essence definitions
ESSENCES = {
    "essence_of_abundance": {
        "name": "Essence of Abundance",
        "guaranteed_mod": "item_rarity",
        "mod_range": (10, 20),
        "tier": 1,
    },
    "essence_of_the_body": {
        "name": "Essence of the Body",
        "guaranteed_mod": "life",
        "mod_range": (30, 50),
        "tier": 1,
    },
    "essence_of_the_mind": {
        "name": "Essence of the Mind",
        "guaranteed_mod": "mana",
        "mod_range": (20, 40),
        "tier": 1,
    },
    "essence_of_flames": {
        "name": "Essence of Flames",
        "guaranteed_mod": "fire_resistance",
        "mod_range": (20, 30),
        "tier": 1,
    },
    "essence_of_ice": {
        "name": "Essence of Ice",
        "guaranteed_mod": "cold_resistance",
        "mod_range": (20, 30),
        "tier": 1,
    },
    "essence_of_lightning": {
        "name": "Essence of Lightning",
        "guaranteed_mod": "lightning_resistance",
        "mod_range": (20, 30),
        "tier": 1,
    },
    "essence_of_torment": {
        "name": "Essence of Torment",
        "guaranteed_mod": "physical_damage",
        "mod_range": (20, 40),
        "tier": 1,
    },
    "essence_of_fear": {
        "name": "Essence of Fear",
        "guaranteed_mod": "armor",
        "mod_range": (50, 100),
        "tier": 1,
    },
}

# Crafting bench recipes
CRAFTING_BENCH = {
    "prefix_life": {"mod": "life", "tier": "T3", "cost": {"chaos_orb": 2}, "slot": "prefix"},
    "prefix_resist_fire": {"mod": "fire_resistance", "tier": "T3", "cost": {"chaos_orb": 1}, "slot": "prefix"},
    "prefix_resist_cold": {"mod": "cold_resistance", "tier": "T3", "cost": {"chaos_orb": 1}, "slot": "prefix"},
    "prefix_resist_lightning": {"mod": "lightning_resistance", "tier": "T3", "cost": {"chaos_orb": 1}, "slot": "prefix"},
    "suffix_attack_speed": {"mod": "attack_speed", "tier": "T4", "cost": {"chaos_orb": 3}, "slot": "suffix"},
    "suffix_cast_speed": {"mod": "cast_speed", "tier": "T4", "cost": {"chaos_orb": 3}, "slot": "suffix"},
    "suffix_movement_speed": {"mod": "movement_speed", "tier": "T4", "cost": {"chaos_orb": 2}, "slot": "suffix"},
    "suffix_crit_chance": {"mod": "critical_strike_chance", "tier": "T3", "cost": {"chaos_orb": 2}, "slot": "suffix"},
}


def apply_orb(item: dict, orb_id: str) -> Tuple[bool, dict, str]:
    """
    Apply an orb to an item.
    
    Returns:
        Tuple of (success, modified_item, message)
    """
    orb = ORBS.get(orb_id)
    if not orb:
        return False, item, "Unknown orb"
    
    if item.get("corrupted"):
        return False, item, "Cannot use orbs on corrupted items"
    
    rarity = item.get("rarity", "normal")
    if rarity not in orb.get("applicable_rarities", []):
        return False, item, f"Cannot use {orb['name']} on {rarity} items"
    
    action = orb["action"]
    
    if action == "reroll_magic":
        from engine.items import generate_mods
        item["explicit_mods"] = generate_mods("magic", item["item_level"], item["template_id"])
        return True, item, "Mods rerolled"
    
    elif action == "upgrade_to_rare":
        from engine.items import generate_mods
        item["rarity"] = "rare"
        item["explicit_mods"] = generate_mods("rare", item["item_level"], item["template_id"])
        return True, item, "Upgraded to rare"
    
    elif action == "return_to_normal":
        item["rarity"] = "normal"
        item["explicit_mods"] = []
        item["crafted_mods"] = []
        item["enchant_mods"] = []
        return True, item, "Returned to normal"
    
    elif action == "reroll_links":
        import random
        sockets = item.get("sockets", [])
        if len(sockets) < 2:
            return False, item, "Item needs at least 2 sockets"
        # Randomize links
        new_links = []
        for i in range(len(sockets) - 1):
            if random.random() < 0.3:
                new_links.append([i, i + 1])
        item["linked_groups"] = new_links
        return True, item, "Socket links rerolled"
    
    elif action == "reroll_rare":
        from engine.items import generate_mods
        item["explicit_mods"] = generate_mods("rare", item["item_level"], item["template_id"])
        return True, item, "Rare mods rerolled"
    
    elif action == "add_mod":
        if len(item.get("explicit_mods", [])) >= 6:
            return False, item, "Item already has maximum mods"
        from engine.items import generate_mods
        new_mods = generate_mods("rare", item["item_level"], item["template_id"])
        if new_mods:
            item["explicit_mods"].append(new_mods[0])
            return True, item, "New mod added"
        return False, item, "Failed to generate mod"
    
    elif action == "reroll_implicit":
        if item.get("implicit_mods"):
            for imp in item["implicit_mods"]:
                if "value" in imp:
                    imp["value"] = random.randint(
                        max(1, imp["value"] - 5),
                        imp["value"] + 10
                    )
            return True, item, "Implicit mods rerolled"
        return False, item, "Item has no implicit mods"
    
    elif action == "reroll_mod_values":
        for mod in item.get("explicit_mods", []):
            if "value" in mod:
                from engine.items import EXPLICIT_MODS, MOD_TIERS
                mod_def = EXPLICIT_MODS.get(mod["mod"], {})
                tier_def = mod_def.get("tiers", {}).get(mod.get("tier", "T6"), {})
                if tier_def:
                    mod["value"] = random.randint(tier_def["min"], tier_def["max"])
        return True, item, "Mod values rerolled"
    
    elif action == "corrupt":
        return apply_corruption(item)
    
    return False, item, "Unknown action"


def apply_corruption(item: dict) -> Tuple[bool, dict, str]:
    """
    Apply Vaal Orb corruption to an item.
    Corruption is permanent and unpredictable.
    """
    if item.get("corrupted"):
        return False, item, "Item is already corrupted"
    
    outcome = random.random()
    
    if outcome < 0.05:
        # 5% chance: item is destroyed
        return True, None, "Item was destroyed by corruption!"
    elif outcome < 0.15:
        # 10% chance: becomes unique (if not already)
        item["corrupted"] = True
        item["rarity"] = "unique"
        item["name"] = f"Corrupted {item['name']}"
        return True, item, "Item became unique through corruption!"
    elif outcome < 0.35:
        # 20% chance: adds an implicit mod
        item["corrupted"] = True
        item["implicit_mods"].append({
            "mod": random.choice(["life", "armor", "evasion", "spell_damage"]),
            "value": random.randint(5, 15),
        })
        return True, item, "New implicit mod added through corruption!"
    else:
        # 65% chance: just becomes corrupted
        item["corrupted"] = True
        return True, item, "Item corrupted"


def apply_essence(item: dict, essence_id: str) -> Tuple[bool, dict, str]:
    """
    Apply an essence to an item.
    Essences guarantee a specific mod with a fixed range.
    """
    essence = ESSENCES.get(essence_id)
    if not essence:
        return False, item, "Unknown essence"
    
    if item.get("corrupted"):
        return False, item, "Cannot use essences on corrupted items"
    
    # Set the item to rare if not already
    if item["rarity"] == "normal":
        item["rarity"] = "rare"
    
    # Add the guaranteed mod
    mod_range = essence["mod_range"]
    guaranteed_mod = {
        "mod": essence["guaranteed_mod"],
        "tier": "T1",
        "value": random.randint(mod_range[0], mod_range[1]),
        "label": f"of {essence['name'].replace('Essence of ', '')}",
    }
    
    # Remove existing mod of same type if present
    item["explicit_mods"] = [
        m for m in item.get("explicit_mods", [])
        if m["mod"] != essence["guaranteed_mod"]
    ]
    item["explicit_mods"].append(guaranteed_mod)
    
    # Fill remaining mod slots
    if len(item["explicit_mods"]) < 6:
        from engine.items import generate_mods
        additional = generate_mods("rare", item["item_level"], item["template_id"])
        for mod in additional[:6 - len(item["explicit_mods"])]:
            if mod["mod"] != essence["guaranteed_mod"]:
                item["explicit_mods"].append(mod)
    
    return True, item, f"Applied {essence['name']}"


def apply_crafting_bench(item: dict, recipe_id: str) -> Tuple[bool, dict, str]:
    """
    Apply a crafting bench recipe to an item.
    Crafts one mod and locks the mod category.
    """
    recipe = CRAFTING_BENCH.get(recipe_id)
    if not recipe:
        return False, item, "Unknown recipe"
    
    if item.get("corrupted"):
        return False, item, "Cannot craft on corrupted items"
    
    if item.get("locked_mod_category"):
        return False, item, "Item already has a crafted mod"
    
    # Check if item has room for this mod
    crafted_count = len(item.get("crafted_mods", []))
    if crafted_count >= 1:
        return False, item, "Item already has a crafted mod"
    
    from engine.items import EXPLICIT_MODS
    mod_def = EXPLICIT_MODS.get(recipe["mod"], {})
    tier_def = mod_def.get("tiers", {}).get(recipe["tier"], {})
    
    if not tier_def:
        return False, item, "Invalid mod tier"
    
    crafted_mod = {
        "mod": recipe["mod"],
        "tier": recipe["tier"],
        "value": random.randint(tier_def["min"], tier_def["max"]),
        "label": tier_def["label"],
        "source": "crafting_bench",
    }
    
    item["crafted_mods"] = [crafted_mod]
    item["locked_mod_category"] = recipe["slot"]
    
    return True, item, f"Crafted {recipe['mod']}"


def apply_quality(item: dict, quality_amount: int) -> Tuple[bool, dict, str]:
    """
    Apply quality to an item or gem.
    Quality increases item stats by up to 20%.
    """
    current_quality = item.get("quality", 0)
    new_quality = min(20, current_quality + quality_amount)
    
    if new_quality == current_quality:
        return False, item, "Quality already at maximum"
    
    item["quality"] = new_quality
    return True, item, f"Quality increased to {new_quality}%"


def cut_gem(gem: dict) -> Tuple[bool, dict, str]:
    """
    Use a Gemcutter's Prism on a gem.
    Increases quality by 1-20% (random).
    """
    current_quality = gem.get("quality", 0)
    if current_quality >= 20:
        return False, gem, "Gem quality already at maximum"
    
    increase = random.randint(1, min(20 - current_quality, 5))
    gem["quality"] = current_quality + increase
    return True, gem, f"Gem quality increased to {gem['quality']}%"
