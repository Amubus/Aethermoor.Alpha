"""
Aethermoor - World Event System

Handles world events (Harvest, Beyond, Blood Moon, Delve, Legion, Blight),
event scheduling, modifiers, activation/deactivation.
"""

import random
from typing import Dict, List, Optional
from datetime import datetime, timezone, timedelta
from utils.helpers import now_utc
from config import get_config

WORLD_EVENTS = {
    "blood_moon": {
        "name": "Blood Moon",
        "description": "The moon turns red, and monsters grow stronger.",
        "interval_hours": 48,
        "duration_hours": 2,
        "modifiers": {
            "monster_damage": 1.25,
            "monster_life": 1.25,
            "loot_quantity": 1.50,
            "xp_multiplier": 1.25,
            "elite_spawn_chance": 2.0,
        },
        "eligible_zones": ["forest", "swamp", "desert", "mountain", "undead", "demonic"],
        "visual_effect": "red_sky",
    },
    "harvest": {
        "name": "Harvest",
        "description": "Sacred crops appear, offering powerful crafting options.",
        "interval_hours": 72,
        "duration_hours": 4,
        "modifiers": {
            "herb_respawn_time": 0.5,
            "mineral_respawn_time": 0.5,
            "gathering_yield": 2.0,
        },
        "eligible_zones": ["forest", "swamp", "desert"],
        "visual_effect": "golden_particles",
    },
    "beyond": {
        "name": "Beyond",
        "description": "Portals to the beyond open, spawning powerful demons.",
        "interval_hours": 96,
        "duration_hours": 1,
        "modifiers": {
            "monster_density": 2.0,
            "elite_spawn_chance": 3.0,
            "unique_spawn_chance": 2.0,
            "loot_quality_shift": 1,
        },
        "eligible_zones": ["demonic", "void", "arcane"],
        "visual_effect": "portal_rifts",
    },
    "delve": {
        "name": "Delve",
        "description": "The underground expands with new caverns to explore.",
        "interval_hours": 120,
        "duration_hours": 6,
        "modifiers": {
            "mineral_respawn_time": 0.3,
            "gathering_yield": 1.5,
            "hidden_room_chance": 3.0,
        },
        "eligible_zones": ["mountain", "labyrinth"],
        "visual_effect": "underground_glow",
    },
    "legion": {
        "name": "Legion",
        "description": "Ancient armies clash, frozen in time. Free them for rewards.",
        "interval_hours": 84,
        "duration_hours": 2,
        "modifiers": {
            "monster_density": 3.0,
            "loot_quantity": 2.0,
            "currency_drop_multiplier": 2.0,
        },
        "eligible_zones": ["forest", "desert", "mountain", "undead"],
        "visual_effect": "army_spirits",
    },
    "blight": {
        "name": "Blight",
        "description": "A creeping corruption spreads. Defend towers from waves of enemies.",
        "interval_hours": 108,
        "duration_hours": 3,
        "modifiers": {
            "monster_density": 1.5,
            "monster_damage": 1.15,
            "loot_quantity": 1.75,
        },
        "eligible_zones": ["swamp", "forest", "undead"],
        "visual_effect": "creeping_blight",
    },
}

# Active event state
_active_events: Dict[str, dict] = {}


def check_event_activation() -> List[str]:
    """
    Check which events should be activated based on their schedules.
    Returns list of event IDs that should start.
    """
    config = get_config()
    now = now_utc()
    activating = []
    
    for event_id, event_def in WORLD_EVENTS.items():
        # Check if event is already active
        if event_id in _active_events:
            continue
        
        # Use config intervals as fallback
        interval = event_def.get("interval_hours", 48)
        duration = event_def.get("duration_hours", 2)
        
        # Simple time-based check using epoch
        epoch_hours = now.timestamp() / 3600
        cycle_position = epoch_hours % interval
        
        if cycle_position < (duration / interval) * interval:
            activating.append(event_id)
    
    return activating


def activate_event(event_id: str) -> Optional[dict]:
    """Activate a world event."""
    event_def = WORLD_EVENTS.get(event_id)
    if not event_id:
        return None
    
    now = now_utc()
    duration = event_def.get("duration_hours", 2)
    
    _active_events[event_id] = {
        "event_id": event_id,
        "name": event_def["name"],
        "started_at": now.isoformat(),
        "ends_at": (now + timedelta(hours=duration)).isoformat(),
        "modifiers": event_def.get("modifiers", {}),
        "eligible_zones": event_def.get("eligible_zones", []),
    }
    
    return _active_events[event_id]


def deactivate_event(event_id: str) -> bool:
    """Deactivate a world event."""
    if event_id in _active_events:
        del _active_events[event_id]
        return True
    return False


def get_active_events() -> List[dict]:
    """Get all currently active events."""
    now = now_utc()
    active = []
    
    expired = []
    for event_id, event_data in _active_events.items():
        ends_at = datetime.fromisoformat(event_data["ends_at"])
        if now >= ends_at:
            expired.append(event_id)
        else:
            active.append(event_data)
    
    for event_id in expired:
        del _active_events[event_id]
    
    return active


def get_event_modifiers(zone_theme: str) -> Dict[str, float]:
    """Get combined modifiers from all active events affecting a zone theme."""
    combined = {}
    
    for event_data in get_active_events():
        if zone_theme in event_data.get("eligible_zones", []):
            for key, value in event_data.get("modifiers", {}).items():
                combined[key] = combined.get(key, 1.0) * value
    
    return combined
