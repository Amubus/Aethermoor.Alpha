"""
Aethermoor - Vendor Engine

Vendor inventory management, restocking, reputation-based pricing,
vendor discovery, haggling system.
"""

import random
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timezone, timedelta
from utils.helpers import now_utc, clamp


def calculate_vendor_price(base_price: int, reputation_tier: str,
                            haggling_skill: int = 0) -> int:
    """
    Calculate the price a vendor offers based on reputation and haggling.
    Higher reputation = better prices.
    """
    reputation_discounts = {
        "hated": 1.25,
        "hostile": 1.15,
        "neutral": 1.0,
        "friendly": 0.90,
        "honored": 0.80,
        "revered": 0.70,
        "exalted": 0.60,
    }
    
    discount = reputation_discounts.get(reputation_tier, 1.0)
    
    # Haggling skill reduces price further (max 15% at skill 100)
    haggling_discount = 1.0 - (haggling_skill * 0.0015)
    
    final_price = int(base_price * discount * haggling_discount)
    return max(1, final_price)


def calculate_vendor_sell_price(base_value: int, reputation_tier: str,
                                 haggling_skill: int = 0) -> int:
    """
    Calculate the price a vendor pays for an item.
    Higher reputation = vendor pays more.
    """
    reputation_bonuses = {
        "hated": 0.15,
        "hostile": 0.20,
        "neutral": 0.25,
        "friendly": 0.35,
        "honored": 0.45,
        "revered": 0.55,
        "exalted": 0.70,
    }
    
    rate = reputation_bonuses.get(reputation_tier, 0.25)
    
    # Haggling increases sell price (max +10% at skill 100)
    haggling_bonus = 1.0 + (haggling_skill * 0.001)
    
    final_price = int(base_value * rate * haggling_bonus)
    return max(1, final_price)


def restock_vendor_inventory(vendor: dict, current_time: datetime = None) -> dict:
    """
    Restock a vendor's inventory based on their restock interval.
    """
    if current_time is None:
        current_time = now_utc()
    
    last_restock = vendor.get("last_restock")
    restock_interval = vendor.get("restock_interval", 3600)  # seconds
    
    if last_restock:
        last_restock_time = datetime.fromisoformat(last_restock)
        time_since_restock = (current_time - last_restock_time).total_seconds()
        
        if time_since_restock < restock_interval:
            return vendor  # Not time to restock yet
    
    # Restock inventory
    inventory = vendor.get("inventory", [])
    for item in inventory:
        current_qty = item.get("current_quantity", 0)
        max_qty = item.get("max_quantity", 10)
        
        # Restock to max
        item["current_quantity"] = max_qty
    
    vendor["last_restock"] = current_time.isoformat()
    return vendor


def discover_vendor(vendor: dict, character_quests: List[int],
                     character_level: int) -> Tuple[bool, str]:
    """
    Check if a vendor should be discoverable by a character.
    """
    if not vendor.get("is_hidden", False):
        return True, "Vendor is visible"
    
    # Check discovery conditions
    conditions = vendor.get("discovery_conditions", [])
    for condition in conditions:
        if condition["type"] == "quest_completed":
            if condition["quest_id"] not in character_quests:
                return False, f"Requires quest {condition['quest_id']} to be completed"
        elif condition["type"] == "level":
            if character_level < condition["value"]:
                return False, f"Requires level {condition['value']}"
        elif condition["type"] == "reputation":
            # Would check reputation here
            pass
    
    return True, "Vendor discovered!"


def haggle(vendor: dict, item_price: int, haggling_skill: int,
           reputation_tier: str) -> Tuple[bool, int, str]:
    """
    Attempt to haggle with a vendor for a better price.
    Success chance based on haggling skill and reputation.
    """
    # Base success chance
    base_chance = 0.3 + (haggling_skill * 0.005)
    
    reputation_bonus = {
        "hated": -0.2,
        "hostile": -0.1,
        "neutral": 0,
        "friendly": 0.1,
        "honored": 0.15,
        "revered": 0.2,
        "exalted": 0.25,
    }
    
    base_chance += reputation_bonus.get(reputation_tier, 0)
    base_chance = clamp(base_chance, 0.05, 0.85)
    
    if random.random() < base_chance:
        # Success: 5-15% discount
        discount = random.uniform(0.05, 0.15)
        new_price = int(item_price * (1 - discount))
        return True, new_price, f"Haggled! {int(discount * 100)}% discount"
    else:
        return False, item_price, "Haggling failed"


def get_vendor_buy_price(vendor: dict, item_template_id: str) -> Optional[dict]:
    """Get the buy price for an item from a vendor."""
    inventory = vendor.get("inventory", [])
    for item in inventory:
        if item.get("item_template_id") == item_template_id:
            return {
                "price": item.get("price", 0),
                "quantity": item.get("current_quantity", 0),
                "restock_in": item.get("restock_interval", vendor.get("restock_interval", 3600)),
            }
    return None
