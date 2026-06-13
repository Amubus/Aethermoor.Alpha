"""
Aethermoor - Respawn Engine

Respawn logic, zone-based respawn configuration, dynamic respawn scaling,
special event respawn modifiers, and respawn check loop.
"""

import random
from typing import Dict, List, Optional
from datetime import datetime, timezone, timedelta
from utils.helpers import now_utc
from config import get_config

# Default respawn configurations by entity type
DEFAULT_RESPAWN_CONFIG = {
    "monster": {"base_time": 30, "variance": 10, "event_modifier": 1.0},
    "elite": {"base_time": 120, "variance": 30, "event_modifier": 0.8},
    "boss": {"base_time": 3600, "variance": 300, "event_modifier": 0.5},
    "chest": {"base_time": 300, "variance": 60, "event_modifier": 1.0},
    "herb": {"base_time": 180, "variance": 30, "event_modifier": 0.5},
    "mineral": {"base_time": 240, "variance": 40, "event_modifier": 0.5},
    "gathering_node": {"base_time": 180, "variance": 30, "event_modifier": 1.0},
}


def calculate_respawn_time(entity_type: str, zone_config: dict = None,
                            event_modifiers: dict = None) -> int:
    """
    Calculate respawn time for an entity type.
    
    Args:
        entity_type: Type of entity (monster, chest, herb, etc.)
        zone_config: Zone-specific configuration overrides
        event_modifiers: Active event modifiers
    
    Returns:
        Respawn time in seconds
    """
    default = DEFAULT_RESPAWN_CONFIG.get(entity_type, DEFAULT_RESPAWN_CONFIG["monster"])
    
    # Base time from zone config or default
    if zone_config:
        base_time = zone_config.get(f"{entity_type}_respawn_time", default["base_time"])
        variance = zone_config.get(f"{entity_type}_respawn_variance", default["variance"])
    else:
        base_time = default["base_time"]
        variance = default["variance"]
    
    # Apply variance
    respawn_time = base_time + random.randint(-variance, variance)
    respawn_time = max(10, respawn_time)  # Minimum 10 seconds
    
    # Apply event modifiers
    if event_modifiers:
        event_mult = event_modifiers.get(f"{entity_type}_respawn_time", 1.0)
        respawn_time = int(respawn_time * event_mult)
    
    return respawn_time


def get_respawn_schedule(zone_config: dict, event_modifiers: dict = None) -> Dict[str, int]:
    """
    Get a full respawn schedule for a zone.
    Returns entity_type -> respawn_time mapping.
    """
    schedule = {}
    for entity_type in DEFAULT_RESPAWN_CONFIG:
        schedule[entity_type] = calculate_respawn_time(
            entity_type, zone_config, event_modifiers
        )
    return schedule


def check_respawns(respawn_trackers: list, current_time: datetime = None) -> list:
    """
    Check which entities are due to respawn.
    
    Args:
        respawn_trackers: List of RespawnTracker objects
        current_time: Current time (defaults to now)
    
    Returns:
        List of trackers that are due to respawn
    """
    if current_time is None:
        current_time = now_utc()
    
    due = []
    for tracker in respawn_trackers:
        if tracker.status == "dead" and tracker.respawn_at <= current_time:
            due.append(tracker)
    
    return due


def apply_event_respawn_modifiers(base_schedule: Dict[str, int],
                                    event_modifiers: dict) -> Dict[str, int]:
    """
    Apply event modifiers to a respawn schedule.
    Events can speed up or slow down respawns.
    """
    modified = dict(base_schedule)
    
    for entity_type, base_time in base_schedule.items():
        modifier = event_modifiers.get(f"{entity_type}_respawn_time", 1.0)
        modified[entity_type] = int(base_time * modifier)
    
    return modified


def respawn_loop(zone_instance_id: str, session, zone_config: dict,
                 event_modifiers: dict = None) -> Dict[str, int]:
    """
    Main respawn check loop for a zone.
    Called periodically to check and process respawns.
    
    Returns:
        Dict of entity_type -> count of entities respawned
    """
    from models.respawn import RespawnTracker
    
    due = RespawnTracker.get_due_respawns(session, zone_instance_id)
    respawned = {}
    
    for tracker in due:
        entity_type = tracker.entity_type
        respawned[entity_type] = respawned.get(entity_type, 0) + 1
        
        # Mark as respawned
        tracker.mark_respawned(session)
        
        # Schedule next respawn
        respawn_time = calculate_respawn_time(
            entity_type, zone_config, event_modifiers
        )
        RespawnTracker.schedule_respawn(
            session,
            zone_instance_id=zone_instance_id,
            entity_type=entity_type,
            entity_id=tracker.entity_id,
            position_x=tracker.position_x,
            position_y=tracker.position_y,
            respawn_seconds=respawn_time,
        )
    
    return respawned
