"""
Aethermoor - Economy Engine

Handles drop rates, pricing, currency definitions, vendor pricing,
exchange price estimation, and economy balancing tools.

Currency System:
- Gold: Base currency for vendor transactions
- Chaos Orb: Common crafting currency
- Exalted Orb: Rare crafting currency
- Divine Orb: Very rare mod reroll currency
- And more...

Pricing Philosophy:
- Vendor prices are fixed formulas based on item properties
- Exchange (player-to-player) prices fluctuate based on supply/demand
- Economy balancing tools let admins adjust multipliers
"""

import random
from typing import Dict, List, Optional, Tuple
from utils.helpers import clamp, weighted_random

# Currency definitions
CURRENCIES = {
    "gold": {
        "name": "Gold",
        "symbol": "G",
        "description": "Standard currency for vendor transactions.",
        "base_value": 1,
        "stack_size": 1000000,
        "sprite_id": "currency_gold",
    },
    "chaos_orb": {
        "name": "Chaos Orb",
        "symbol": "CO",
        "description": "Rerolls all explicit mods on a rare item.",
        "base_value": 150,
        "stack_size": 20,
        "sprite_id": "currency_chaos",
    },
    "exalted_orb": {
        "name": "Exalted Orb",
        "symbol": "EX",
        "description": "Adds a new random explicit mod to a rare item.",
        "base_value": 3000,
        "stack_size": 20,
        "sprite_id": "currency_exalted",
    },
    "divine_orb": {
        "name": "Divine Orb",
        "symbol": "DIV",
        "description": "Rerolls the numeric values of explicit mods.",
        "base_value": 2000,
        "stack_size": 20,
        "sprite_id": "currency_divine",
    },
    "alteration_orb": {
        "name": "Orb of Alteration",
        "symbol": "ALT",
        "description": "Rerolls explicit mods on a magic item.",
        "base_value": 5,
        "stack_size": 20,
        "sprite_id": "currency_alteration",
    },
    "alchemy_orb": {
        "name": "Orb of Alchemy",
        "symbol": "ALC",
        "description": "Upgrades a normal item to rare.",
        "base_value": 30,
        "stack_size": 20,
        "sprite_id": "currency_alchemy",
    },
    "scouring_orb": {
        "name": "Orb of Scouring",
        "symbol": "SC",
        "description": "Returns an item to normal rarity.",
        "base_value": 10,
        "stack_size": 20,
        "sprite_id": "currency_scouring",
    },
    "fusing_orb": {
        "name": "Orb of Fusing",
        "symbol": "FUS",
        "description": "Randomizes socket links on an item.",
        "base_value": 20,
        "stack_size": 20,
        "sprite_id": "currency_fusing",
    },
    "blessed_orb": {
        "name": "Blessed Orb",
        "symbol": "BL",
        "description": "Rerolls the numeric values of implicit mods.",
        "base_value": 25,
        "stack_size": 20,
        "sprite_id": "currency_blessed",
    },
    "regret_orb": {
        "name": "Orb of Regret",
        "symbol": "REG",
        "description": "Grants a passive skill point refund.",
        "base_value": 500,
        "stack_size": 20,
        "sprite_id": "currency_regret",
    },
    "gemcutter_prism": {
        "name": "Gemcutter's Prism",
        "symbol": "GCP",
        "description": "Increases the quality of a skill gem.",
        "base_value": 40,
        "stack_size": 20,
        "sprite_id": "currency_gcp",
    },
    "vaal_orb": {
        "name": "Vaal Orb",
        "symbol": "VAAL",
        "description": "Corrupts an item with unpredictable results.",
        "base_value": 100,
        "stack_size": 20,
        "sprite_id": "currency_vaal",
    },
}

# Economy multipliers (admin-configurable)
economy_multipliers = {
    "drop_rate": 1.0,
    "gold_drop": 1.0,
    "currency_drop": 1.0,
    "vendor_buy": 1.0,  # What vendors pay (fraction of value)
    "vendor_sell": 1.0,  # What vendors charge (multiplier of value)
    "exchange_tax": 0.05,  # 5% tax on exchange sales
}


def resolve_drop_table(drop_table: List[dict], drop_rate_multiplier: float = None) -> List[dict]:
    """
    Resolve a monster's drop table into actual drops.
    
    Args:
        drop_table: List of drop entries from monster generation
        drop_rate_multiplier: Global drop rate multiplier
    
    Returns:
        List of actual drops with quantities
    """
    if drop_rate_multiplier is None:
        drop_rate_multiplier = economy_multipliers["drop_rate"]
    
    drops = []
    
    for entry in drop_table:
        adjusted_chance = entry["chance"] * drop_rate_multiplier
        adjusted_chance = clamp(adjusted_chance, 0, 1)
        
        if random.random() < adjusted_chance:
            if entry["type"] == "gold":
                amount = random.randint(entry["min_amount"], entry["max_amount"])
                amount = int(amount * economy_multipliers["gold_drop"])
                drops.append({
                    "type": "gold",
                    "amount": amount,
                })
            elif entry["type"] == "currency":
                # Roll which currency
                currency_weights = [(cid, cdata["base_value"]) for cid, cdata in CURRENCIES.items() if cid != "gold"]
                # Invert weights so rarer currencies are less likely
                currency_weights = [(cid, 1.0 / max(w, 1)) for cid, w in currency_weights]
                currency_id = weighted_random(currency_weights)
                
                quantity = 1
                if currency_id == "gold":
                    quantity = random.randint(1, 10)
                
                drops.append({
                    "type": "currency",
                    "currency_id": currency_id,
                    "quantity": quantity,
                })
            elif entry["type"] == "equipment":
                drops.append({
                    "type": "equipment",
                    "min_level": entry["min_level"],
                    "max_level": entry["max_level"],
                })
            elif entry["type"] == "consumable":
                drops.append({
                    "type": "consumable",
                    "subtype": random.choice(["health_potion", "mana_potion", "scroll"]),
                    "quantity": random.randint(1, 3),
                })
    
    return drops


def calculate_vendor_buy_price(item_value: int, item_rarity: str = "normal") -> int:
    """
    Calculate what a vendor will pay for an item.
    Vendors pay a fraction of the item's estimated value.
    """
    base_rate = {
        "normal": 0.25,
        "magic": 0.40,
        "rare": 0.60,
        "unique": 0.80,
    }
    rate = base_rate.get(item_rarity, 0.25)
    return int(item_value * rate * economy_multipliers["vendor_buy"])


def calculate_vendor_sell_price(base_cost: int, markup: float = 1.0) -> int:
    """
    Calculate what a vendor charges for an item.
    """
    return int(base_cost * markup * economy_multipliers["vendor_sell"])


def estimate_exchange_price(item_data: dict) -> int:
    """
    Estimate the player-to-player exchange price for an item.
    Based on item properties, rarity, and mods.
    Returns price in gold equivalent.
    """
    base = item_data.get("item_level", 1) * 10
    
    rarity_mult = {"normal": 1, "magic": 3, "rare": 10, "unique": 50}
    base *= rarity_mult.get(item_data.get("rarity", "normal"), 1)
    
    # Mod value
    for mod in item_data.get("explicit_mods", []):
        tier_num = int(mod.get("tier", "T6")[1])
        base += (7 - tier_num) * 100
    
    # Quality
    base *= (1 + item_data.get("quality", 0) / 100)
    
    # Corruption
    if item_data.get("corrupted"):
        base *= 1.5
    
    return int(base)


def currency_to_gold(currency_id: str, quantity: int = 1) -> int:
    """Convert a currency amount to gold equivalent."""
    currency = CURRENCIES.get(currency_id)
    if not currency:
        return 0
    return currency["base_value"] * quantity


def gold_to_currency(gold_amount: int, currency_id: str) -> int:
    """Convert gold to currency quantity."""
    currency = CURRENCIES.get(currency_id)
    if not currency:
        return 0
    return gold_amount // currency["base_value"]


def set_economy_multiplier(key: str, value: float) -> bool:
    """Set an economy multiplier (admin function)."""
    if key in economy_multipliers:
        economy_multipliers[key] = max(0.1, min(value, 10.0))
        return True
    return False


def get_economy_status() -> dict:
    """Get current economy multiplier status."""
    return dict(economy_multipliers)


def get_currency_info(currency_id: str = None) -> dict:
    """Get currency information."""
    if currency_id:
        return CURRENCIES.get(currency_id, {})
    return {cid: {k: v for k, v in data.items() if k != "sprite_id"}
            for cid, data in CURRENCIES.items()}
