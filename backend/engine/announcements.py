"""
Aethermoor - Announcement System

Global announcement system, achievement triggers,
announcement formatting, cooldown management.
"""

import time
from typing import Dict, List, Optional
from datetime import datetime, timezone
from utils.helpers import now_utc

# Announcement types and their formatting
ANNOUNCEMENT_FORMATS = {
    "achievement": {
        "prefix": "🏆",
        "color": "gold",
        "template": "{player} has achieved: {achievement}!",
    },
    "level_up": {
        "prefix": "⬆️",
        "color": "green",
        "template": "{player} has reached level {level}!",
    },
    "boss_defeated": {
        "prefix": "💀",
        "color": "red",
        "template": "{player} has defeated {boss}!",
    },
    "unique_found": {
        "prefix": "✨",
        "color": "orange",
        "template": "{player} has found: {item}!",
    },
    "guild": {
        "prefix": "⚔️",
        "color": "blue",
        "template": "[{guild}] {message}",
    },
    "event": {
        "prefix": "🌟",
        "color": "purple",
        "template": "{event_name} has begun!",
    },
    "event_end": {
        "prefix": "🌙",
        "color": "gray",
        "template": "{event_name} has ended.",
    },
    "system": {
        "prefix": "📢",
        "color": "white",
        "template": "{message}",
    },
    "maintenance": {
        "prefix": "🔧",
        "color": "yellow",
        "template": "{message}",
    },
}

# Cooldown management per announcement type
_announcement_cooldowns: Dict[str, float] = {
    "achievement": 30,  # seconds between achievement announcements
    "level_up": 60,
    "boss_defeated": 120,
    "unique_found": 60,
    "guild": 10,
    "event": 0,  # No cooldown for events
    "event_end": 0,
    "system": 5,
    "maintenance": 300,
}

_last_announcement_time: Dict[str, float] = {}


def create_announcement(announcement_type: str, **kwargs) -> Optional[dict]:
    """
    Create a formatted announcement.
    Returns None if cooldown is active.
    """
    cooldown = _announcement_cooldowns.get(announcement_type, 60)
    now = time.time()
    
    # Check cooldown
    last_time = _last_announcement_time.get(announcement_type, 0)
    if now - last_time < cooldown:
        return None
    
    fmt = ANNOUNCEMENT_FORMATS.get(announcement_type, ANNOUNCEMENT_FORMATS["system"])
    
    try:
        message = fmt["template"].format(**kwargs)
    except KeyError:
        message = kwargs.get("message", "Announcement")
    
    _last_announcement_time[announcement_type] = now
    
    return {
        "type": announcement_type,
        "message": message,
        "prefix": fmt["prefix"],
        "color": fmt["color"],
        "timestamp": now_utc().isoformat(),
    }


def format_achievement(player_name: str, achievement_name: str) -> Optional[dict]:
    """Format an achievement announcement."""
    return create_announcement(
        "achievement",
        player=player_name,
        achievement=achievement_name,
    )


def format_level_up(player_name: str, level: int) -> Optional[dict]:
    """Format a level up announcement."""
    return create_announcement(
        "level_up",
        player=player_name,
        level=level,
    )


def format_boss_defeated(player_name: str, boss_name: str) -> Optional[dict]:
    """Format a boss defeat announcement."""
    return create_announcement(
        "boss_defeated",
        player=player_name,
        boss=boss_name,
    )


def format_unique_found(player_name: str, item_name: str) -> Optional[dict]:
    """Format a unique item found announcement."""
    return create_announcement(
        "unique_found",
        player=player_name,
        item=item_name,
    )


def format_system_message(message: str) -> Optional[dict]:
    """Format a system announcement."""
    return create_announcement("system", message=message)


def format_event_start(event_name: str) -> Optional[dict]:
    """Format an event start announcement."""
    return create_announcement("event", event_name=event_name)


def format_event_end(event_name: str) -> Optional[dict]:
    """Format an event end announcement."""
    return create_announcement("event_end", event_name=event_name)
