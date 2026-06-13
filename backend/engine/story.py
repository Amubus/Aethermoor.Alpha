"""
Aethermoor - Story Engine

Story progression tracking, act management, cutscene triggering,
codex management, quest chain progression.
"""

from typing import Dict, List, Optional
from datetime import datetime, timezone
from utils.helpers import now_utc

# Story acts and their steps
STORY_ACTS = {
    1: {
        "name": "The Awakening",
        "description": "You awaken in a strange land with no memory of how you got here.",
        "steps": [
            {"id": "intro", "name": "Awakening", "description": "Open your eyes in the tutorial area."},
            {"id": "meet_guide", "name": "A Mysterious Guide", "description": "Meet the NPC who will guide you."},
            {"id": "first_combat", "name": "First Blood", "description": "Defeat your first monster."},
            {"id": "leave_tutorial", "name": "Into the Wild", "description": "Leave the tutorial zone."},
            {"id": "act1_boss", "name": "The Forest Guardian", "description": "Defeat the Guardian of the Forest."},
        ],
        "boss": "forest_guardian",
        "zones": ["tutorial", "forest_1", "forest_2", "forest_boss"],
    },
    2: {
        "name": "The Swamp of Sorrows",
        "description": "A dark swamp threatens to consume the nearby villages.",
        "steps": [
            {"id": "arrive_swamp", "name": "Into the Mire", "description": "Enter the Swamp of Sorrows."},
            {"id": "village_plea", "name": "A Village in Need", "description": "Help the swamp village."},
            {"id": "swamp_exploration", "name": "Deep in the Muck", "description": "Explore the heart of the swamp."},
            {"id": "act2_boss", "name": "The Bog Mother", "description": "Defeat the ancient swamp entity."},
        ],
        "boss": "bog_mother",
        "zones": ["swamp_1", "swamp_2", "swamp_village", "swamp_boss"],
    },
    3: {
        "name": "The Burning Desert",
        "description": "Ancient ruins hold secrets in the scorching sands.",
        "steps": [
            {"id": "arrive_desert", "name": "Scorched Earth", "description": "Enter the Burning Desert."},
            {"id": "ruins_discovery", "name": "Ancient Ruins", "description": "Discover the lost civilization."},
            {"id": "desert_trials", "name": "Trials of Sand", "description": "Complete the desert trials."},
            {"id": "act3_boss", "name": "The Sand King", "description": "Defeat the ruler of the desert."},
        ],
        "boss": "sand_king",
        "zones": ["desert_1", "desert_2", "desert_ruins", "desert_boss"],
    },
}

# Codex lore entries
CODEX_LORE = {
    "world_origin": {
        "title": "The Origin of Aethermoor",
        "content": "In the beginning, there was only the Void. From the Void emerged the First Light, which shattered into seven shards. Each shard became a realm, and from these realms, Aethermoor was born.",
        "discovery_trigger": "story_step:intro",
        "act": 1,
    },
    "the_guide": {
        "title": "The Mysterious Guide",
        "content": "The figure before you seems to exist between worlds. They speak of a great darkness approaching, and of your role in stopping it. But can they be trusted?",
        "discovery_trigger": "story_step:meet_guide",
        "act": 1,
    },
    "forest_guardian": {
        "title": "The Forest Guardian",
        "content": "Once a protector of the ancient woods, the Guardian has been corrupted by a dark force. Its roots now spread corruption through the forest floor.",
        "discovery_trigger": "story_step:act1_boss",
        "act": 1,
    },
    "bog_mother": {
        "title": "The Bog Mother",
        "content": "An ancient entity that predates the swamp itself. The Bog Mother is neither good nor evil - she simply IS, and her hunger knows no bounds.",
        "discovery_trigger": "story_step:act2_boss",
        "act": 2,
    },
    "sand_king": {
        "title": "The Sand King",
        "content": "Once a mortal ruler who sought immortality through forbidden magic. He achieved his goal, but at the cost of his humanity and his kingdom.",
        "discovery_trigger": "story_step:act3_boss",
        "act": 3,
    },
}


def advance_story(story_progress: dict, step_id: str) -> dict:
    """
    Advance the story to a new step.
    """
    if story_progress.get("current_step"):
        if "completed_steps" not in story_progress:
            story_progress["completed_steps"] = []
        story_progress["completed_steps"].append(story_progress["current_step"])
    
    story_progress["current_step"] = step_id
    story_progress["last_updated"] = now_utc().isoformat()
    
    # Check if this completes the current act
    current_act = story_progress.get("current_act", 1)
    act_data = STORY_ACTS.get(current_act, {})
    step_ids = [s["id"] for s in act_data.get("steps", [])]
    
    if step_id == step_ids[-1] if step_ids else False:
        # Act completed
        if "completed_acts" not in story_progress:
            story_progress["completed_acts"] = []
        story_progress["completed_acts"].append(current_act)
        story_progress["current_act"] = current_act + 1
        story_progress["current_step"] = "intro"
    
    return story_progress


def get_cutscene_trigger(step_id: str) -> Optional[dict]:
    """Get cutscene data for a story step."""
    cutscenes = {
        "intro": {"id": "awakening", "name": "The Awakening", "skippable": True},
        "meet_guide": {"id": "guide_meeting", "name": "A Mysterious Stranger", "skippable": True},
        "act1_boss": {"id": "boss_forest", "name": "The Forest Guardian Awakens", "skippable": False},
        "act2_boss": {"id": "boss_swamp", "name": "The Bog Mother Rises", "skippable": False},
        "act3_boss": {"id": "boss_desert", "name": "The Sand King's Last Stand", "skippable": False},
    }
    return cutscenes.get(step_id)


def get_codex_entry(entry_id: str) -> Optional[dict]:
    """Get a codex lore entry."""
    entry = CODEX_LORE.get(entry_id)
    if entry:
        return {**entry, "entry_id": entry_id}
    return None


def get_available_codex(completed_steps: List[str]) -> List[dict]:
    """Get codex entries that should be available based on story progress."""
    available = []
    for entry_id, entry in CODEX_LORE.items():
        trigger = entry.get("discovery_trigger", "")
        if trigger.startswith("story_step:"):
            required_step = trigger.split(":")[1]
            if required_step in completed_steps:
                available.append({**entry, "entry_id": entry_id})
    return available
