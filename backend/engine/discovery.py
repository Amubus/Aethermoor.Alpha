"""
Aethermoor - Discovery Engine

Discovery tracking, codex management, hint system,
contextual hints, discovery triggers, mentor system.
"""

from typing import Dict, List, Optional, Tuple
from datetime import datetime, timezone
from utils.helpers import now_utc

# Discovery triggers
DISCOVERY_TRIGGERS = {
    "first_kill": {"type": "monster", "condition": "kill_count == 1", "codex_level": 2},
    "kill_100": {"type": "monster", "condition": "kill_count >= 100", "codex_level": 3},
    "first_use": {"type": "item", "condition": "use_count == 1", "codex_level": 2},
    "first_visit": {"type": "zone", "condition": "visit_count == 1", "codex_level": 1},
    "first_craft": {"type": "recipe", "condition": "craft_count == 1", "codex_level": 2},
    "boss_defeated": {"type": "boss", "condition": "kill_count == 1", "codex_level": 3},
    "secret_found": {"type": "secret", "condition": "found == True", "codex_level": 3},
}

# Contextual hints based on character level and zone
CONTEXTUAL_HINTS = {
    "tutorial": [
        "Use WASD to move your character.",
        "Click on enemies to attack them.",
        "Press E to interact with objects.",
        "Check your inventory with I.",
    ],
    "forest_1": [
        "Watch out for wolf packs - they attack together.",
        "Herbs glow with a faint green light.",
        "Chests may contain valuable equipment.",
        "The deeper you go, the stronger the monsters.",
    ],
    "swamp_1": [
        "Poison is common here - bring antidotes.",
        "The Bog Mother lurks in the deepest swamp.",
        "Some monsters here can summon allies.",
        "Watch your step - the ground is treacherous.",
    ],
    "desert_1": [
        "Fire resistance is highly recommended.",
        "Ancient ruins contain powerful artifacts.",
        "Sand worms emerge from the ground without warning.",
        "Water is scarce - manage your potions wisely.",
    ],
}

# Mentor system hints
MENTOR_HINTS = {
    "new_player": [
        "Welcome to Aethermoor! Start by completing the tutorial.",
        "Talk to NPCs with exclamation marks for quests.",
        "Defeating monsters grants XP and loot.",
        "Visit the town to trade and rest.",
    ],
    "level_10": [
        "You've reached level 10! Consider allocating passive skill points.",
        "New zones are now available. Check the world map.",
        "Try crafting some potions for your adventures.",
        "Join a guild for additional benefits.",
    ],
    "level_25": [
        "You're becoming experienced! Consider dual-classing.",
        "Elite monsters drop better loot.",
        "The exchange allows trading with other players.",
        "Check the challenge list for bonus rewards.",
    ],
    "level_50": [
        "You've reached the mid-game! Ascendancy classes are now available.",
        "The labyrinth awaits - prepare carefully.",
        "Endgame content starts to open up.",
        "Consider focusing on a specific build.",
    ],
}


def trigger_discovery(character_id: int, trigger_type: str,
                      entity_id: str, context: dict = None) -> dict:
    """
    Trigger a discovery event.
    
    Returns:
        Discovery result with codex entry info
    """
    trigger = DISCOVERY_TRIGGERS.get(trigger_type)
    if not trigger:
        return {"discovered": False, "message": "Unknown trigger"}
    
    return {
        "discovered": True,
        "entry_type": trigger["type"],
        "entry_id": entity_id,
        "discovery_level": trigger["codex_level"],
        "message": f"New {trigger['type']} discovered!",
    }


def get_contextual_hints(zone_id: str, character_level: int) -> List[str]:
    """Get hints appropriate for the character's current situation."""
    hints = []
    
    # Zone-specific hints
    zone_hints = CONTEXTUAL_HINTS.get(zone_id, [])
    hints.extend(zone_hints[:2])  # Show max 2 zone hints
    
    # Level-based mentor hints
    if character_level <= 5:
        hints.extend(MENTOR_HINTS.get("new_player", [])[:2])
    elif character_level <= 15:
        hints.extend(MENTOR_HINTS.get("level_10", [])[:2])
    elif character_level <= 30:
        hints.extend(MENTOR_HINTS.get("level_25", [])[:2])
    elif character_level >= 50:
        hints.extend(MENTOR_HINTS.get("level_50", [])[:2])
    
    return hints


def calculate_codex_completion(character_entries: List[dict],
                                total_entries: Dict[str, int]) -> dict:
    """
    Calculate codex completion percentage by category.
    """
    completion = {}
    total_count = 0
    discovered_count = 0
    
    for entry_type, total in total_entries.items():
        discovered = sum(1 for e in character_entries if e["entry_type"] == entry_type)
        completion[entry_type] = {
            "discovered": discovered,
            "total": total,
            "percent": round(discovered / total * 100, 1) if total > 0 else 0,
        }
        total_count += total
        discovered_count += discovered
    
    completion["overall"] = {
        "discovered": discovered_count,
        "total": total_count,
        "percent": round(discovered_count / total_count * 100, 1) if total_count > 0 else 0,
    }
    
    return completion
