"""
Aethermoor - Dynamic Pricing Engine

Exchange price calculation, market value estimation,
price history tracking.
"""

import random
from typing import Dict, List, Optional
from datetime import datetime, timezone, timedelta
from utils.helpers import now_utc, clamp

# Price history storage
_price_history: Dict[str, List[dict]] = {}
_current_prices: Dict[str, float] = {}


def calculate_exchange_price(item_data: dict, supply: int = 0,
                              demand: int = 0) -> int:
    """
    Calculate dynamic exchange price based on item properties
    and market supply/demand.
    """
    # Base value from item properties
    base_value = item_data.get("item_level", 1) * 10
    
    rarity_mult = {"normal": 1, "magic": 3, "rare": 10, "unique": 50}
    base_value *= rarity_mult.get(item_data.get("rarity", "normal"), 1)
    
    # Mod value
    for mod in item_data.get("explicit_mods", []):
        tier_num = int(mod.get("tier", "T6")[1])
        base_value += (7 - tier_num) * 100
    
    # Quality bonus
    base_value *= (1 + item_data.get("quality", 0) / 100)
    
    # Corruption
    if item_data.get("corrupted"):
        base_value *= 1.5
    
    # Supply/demand adjustment
    if supply > 0 and demand > 0:
        ratio = demand / supply
        base_value *= clamp(ratio, 0.5, 3.0)
    elif demand > supply:
        base_value *= 1.2  # High demand
    elif supply > demand:
        base_value *= 0.8  # High supply
    
    return int(base_value)


def record_price(item_id: str, price: int, currency: str = "gold"):
    """Record a price point for history tracking."""
    if item_id not in _price_history:
        _price_history[item_id] = []
    
    _price_history[item_id].append({
        "price": price,
        "currency": currency,
        "timestamp": now_utc().isoformat(),
    })
    
    # Keep only last 100 price points
    if len(_price_history[item_id]) > 100:
        _price_history[item_id] = _price_history[item_id][-100:]
    
    _current_prices[item_id] = price


def get_price_history(item_id: str, limit: int = 50) -> List[dict]:
    """Get price history for an item."""
    history = _price_history.get(item_id, [])
    return history[-limit:]


def get_current_price(item_id: str) -> Optional[int]:
    """Get the current estimated price for an item."""
    return _current_prices.get(item_id)


def get_market_summary() -> dict:
    """Get a summary of the current market state."""
    if not _current_prices:
        return {"total_listings": 0, "average_price": 0, "items_tracked": 0}
    
    prices = list(_current_prices.values())
    return {
        "total_listings": len(_current_prices),
        "average_price": int(sum(prices) / len(prices)) if prices else 0,
        "highest_price": max(prices) if prices else 0,
        "lowest_price": min(prices) if prices else 0,
        "items_tracked": len(_current_prices),
    }


def estimate_currency_value(currency_id: str, gold_amount: int) -> float:
    """Estimate how much of a currency a gold amount can buy."""
    from engine.economy import CURRENCIES
    currency = CURRENCIES.get(currency_id)
    if not currency:
        return 0
    return gold_amount / currency["base_value"]
