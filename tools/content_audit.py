"""
Aethermoor content audit (Phase 0.5 Tasks 3-4).

Walks the exported content snapshot, validates every JSON file parses, and counts
entities. Counting heuristic: for each file, sum the lengths of list-valued keys
and the sizes of dict-of-entities maps, attributing them to a content category
derived from the folder + key name. Read-only; prints a summary.

Usage: python tools/content_audit.py
"""
import json
import os
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    "migration", "content_export")

# Folder -> high-level category for aggregation
FOLDER_CATEGORY = {
    "monsters": "Monsters", "items": "Items", "templates": "Templates",
    "skills": "Skills", "quests": "Quests", "npcs": "NPCs", "dialogue": "Dialogue",
    "story": "Story/Lore", "factions": "Factions", "vendors": "Vendors",
    "zones": "Zones", "respawn": "Spawn/Respawn", "gathering": "Gathering",
    "minions": "Minions", "events": "Events", "dungeons": "Dungeons",
    "characters": "Classes", "Classes": "Classes", "Crafting": "Crafting",
    "Enemies": "Monsters", "Items": "Items", "Skills": "Skills",
    "Quests": "Quests", "World": "Zones", "lore": "Story/Lore",
}

# Keys whose list length is a meaningful entity count
ENTITY_KEYS = {
    "quests", "npcs", "monsters", "spawn_groups", "support_gems", "active_gems",
    "skill_gems", "gems", "items", "recipes", "vendors", "factions", "zones",
    "regions", "biomes", "waypoints", "events", "dungeons", "classes",
    "cutscenes", "acts", "entries", "nodes", "keystones", "jewels", "dialogue",
    "lines", "minions", "plants", "minerals", "enemies", "modifiers", "currencies",
}

def categorize(relpath):
    parts = relpath.replace("\\", "/").split("/")
    for p in parts:
        if p in FOLDER_CATEGORY:
            return FOLDER_CATEGORY[p]
    return parts[0] if parts else "Other"

def count_entities(obj):
    """Return (count, breakdown dict) of identifiable entities in a parsed JSON."""
    total = 0
    breakdown = {}
    if isinstance(obj, list):
        return len(obj), {"<root list>": len(obj)}
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, list) and (k in ENTITY_KEYS or len(v) > 3):
                if v and isinstance(v[0], (dict, str)):
                    breakdown[k] = len(v)
                    total += len(v)
            elif isinstance(v, dict) and k in ENTITY_KEYS:
                breakdown[k] = len(v)
                total += len(v)
            elif isinstance(v, dict) and len(v) > 3 and all(
                isinstance(x, dict) for x in v.values()
            ):
                # dict-of-entities (e.g. {id: {...}, id2: {...}})
                breakdown[k] = len(v)
                total += len(v)
    return total, breakdown

def main():
    files = []
    for base, _, names in os.walk(ROOT):
        for n in names:
            if n.endswith(".json"):
                files.append(os.path.join(base, n))
    files.sort()

    cat_totals = defaultdict(int)
    cat_files = defaultdict(int)
    errors = []
    per_file = []
    grand = 0

    for f in files:
        rel = os.path.relpath(f, ROOT)
        try:
            with open(f, "r", encoding="utf-8") as fh:
                data = json.load(fh)
        except Exception as e:
            errors.append((rel, str(e)))
            continue
        cnt, bd = count_entities(data)
        cat = categorize(rel)
        cat_totals[cat] += cnt
        cat_files[cat] += 1
        grand += cnt
        per_file.append((rel, cat, cnt, bd))

    print("=" * 70)
    print(f"FILES SCANNED: {len(files)}   PARSE ERRORS: {len(errors)}")
    print("=" * 70)
    print("\n--- CATEGORY TOTALS (entities / files) ---")
    for cat in sorted(cat_totals, key=lambda c: -cat_totals[c]):
        print(f"  {cat:18s} {cat_totals[cat]:6d} entities  ({cat_files[cat]} files)")
    print(f"\n  GRAND TOTAL (heuristic): {grand} entities across {len(files)} files")

    if errors:
        print("\n--- PARSE ERRORS ---")
        for rel, e in errors:
            print(f"  ! {rel}: {e}")

    print("\n--- PER-FILE BREAKDOWN ---")
    for rel, cat, cnt, bd in per_file:
        bdstr = ", ".join(f"{k}={v}" for k, v in sorted(bd.items(), key=lambda x: -x[1])[:5])
        print(f"  [{cat:14s}] {cnt:5d}  {rel}")
        if bdstr:
            print(f"                     ({bdstr})")

if __name__ == "__main__":
    main()
