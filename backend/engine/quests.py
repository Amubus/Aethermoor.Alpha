"""
Aethermoor - Quest Engine

Quest acceptance, progress tracking, objective completion,
reward distribution, quest chain management, quest guide system.
"""

from typing import Dict, List, Optional, Tuple
from datetime import datetime, timezone
from utils.helpers import now_utc


def accept_quest(character_id: int, quest_id: int,
                 quest_data: dict, character_level: int) -> Tuple[bool, dict, str]:
    """
    Accept a quest for a character.
    """
    # Check level requirements
    requirements = quest_data.get("requirements", [])
    for req in requirements:
        if req["type"] == "level" and character_level < req["value"]:
            return False, {}, f"Requires level {req['value']}"
        if req["type"] == "quest_completed":
            # Check if prerequisite quest is completed
            pass  # Would check character_quests table
    
    # Initialize objectives
    objectives = []
    for i, obj in enumerate(quest_data.get("objectives", [])):
        objectives.append({
            "index": i,
            "type": obj.get("type", "kill"),
            "target": obj.get("target", ""),
            "current": 0,
            "target_count": obj.get("count", 1),
        })
    
    return True, {
        "quest_id": quest_id,
        "objectives": objectives,
        "status": "active",
    }, f"Quest accepted: {quest_data.get('name', 'Unknown')}"


def update_quest_progress(quest_progress: dict, objective_type: str,
                          target: str, amount: int = 1) -> Tuple[bool, str]:
    """
    Update progress on a quest objective.
    """
    updated = False
    for obj in quest_progress.get("objectives", []):
        if obj["type"] == objective_type and obj["target"] == target:
            if obj["current"] < obj["target_count"]:
                obj["current"] = min(obj["target_count"], obj["current"] + amount)
                updated = True
    
    return updated, "Progress updated" if updated else "No matching objective"


def check_quest_completion(quest_progress: dict) -> bool:
    """Check if all quest objectives are complete."""
    objectives = quest_progress.get("objectives", [])
    if not objectives:
        return False
    return all(obj["current"] >= obj["target_count"] for obj in objectives)


def complete_quest(quest_progress: dict, quest_data: dict) -> Tuple[bool, dict, str]:
    """
    Complete a quest and distribute rewards.
    """
    if not check_quest_completion(quest_progress):
        return False, {}, "Quest objectives not complete"
    
    rewards = quest_data.get("rewards", [])
    reward_summary = []
    
    for reward in rewards:
        if reward["type"] == "xp":
            reward_summary.append(f"{reward['value']} XP")
        elif reward["type"] == "gold":
            reward_summary.append(f"{reward['value']} Gold")
        elif reward["type"] == "item":
            reward_summary.append(f"Item: {reward.get('item_id', 'Unknown')}")
        elif reward["type"] == "skill_point":
            reward_summary.append("1 Skill Point")
    
    quest_progress["status"] = "completed"
    quest_progress["completed_at"] = now_utc().isoformat()
    
    return True, {
        "rewards": rewards,
        "next_quest_id": quest_data.get("next_quest_id"),
    }, f"Quest completed! Rewards: {', '.join(reward_summary)}"


def get_quest_guide(quest_data: dict, current_progress: dict) -> List[str]:
    """
    Get contextual hints for a quest based on current progress.
    """
    guide = quest_data.get("guide", [])
    hints = []
    
    for hint in guide:
        # Show hints for incomplete objectives
        for obj in current_progress.get("objectives", []):
            if obj["current"] < obj["target_count"]:
                if hint.get("objective_type") == obj["type"]:
                    hints.append(hint["text"])
    
    if not hints:
        hints.append(quest_data.get("description", "No hints available."))
    
    return hints


def get_available_quests(character_level: int, current_zone: str,
                         completed_quests: List[int],
                         all_quests: List[dict]) -> List[dict]:
    """Get quests available to a character."""
    available = []
    for quest in all_quests:
        # Check if already completed (and not repeatable)
        if quest["id"] in completed_quests and not quest.get("is_repeatable"):
            continue
        
        # Check level requirements
        meets_requirements = True
        for req in quest.get("requirements", []):
            if req["type"] == "level" and character_level < req["value"]:
                meets_requirements = False
                break
        
        if meets_requirements:
            available.append(quest)
    
    return available
