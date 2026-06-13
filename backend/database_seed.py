"""
Aethermoor - Database Seeder

Seeds the database with reference data from world_data JSON files.
Run this once during initial setup or when world_data is updated.

Usage:
    python database_seed.py [--force]
"""

import os
import sys
import json
import argparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import db, Base, engine


def seed_passive_tree(force=False):
    """Seed passive_tree_nodes from passive_tree.json."""
    from models.skill import PassiveTreeNode
    from sqlalchemy import text, inspect

    passive_tree_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "world_data", "skills", "passive_tree.json")
    if not os.path.exists(passive_tree_path):
        print(f"[SEED] passive_tree.json not found at {passive_tree_path}, skipping")
        return

    with open(passive_tree_path, "r") as f:
        tree = json.load(f)

    print(f"[SEED] Seeding {len(tree['nodes'])} passive tree nodes...")

    with db.engine.connect() as conn:
        result = conn.execute(text("SELECT COUNT(*) FROM passive_tree_nodes"))
        existing = result.fetchone()[0]
    if existing > 0 and not force:
        print(f"[SEED] passive_tree_nodes already has {existing} rows. Use --force to reseed.")
        return

    if force and existing > 0:
        print(f"[SEED] Force reseed: deleting {existing} existing nodes...")
        with db.engine.connect() as conn:
            conn.execute(text("DELETE FROM passive_tree_nodes"))
            conn.commit()

    nodes_added = 0
    with db.session_context() as session:
        for node in tree["nodes"]:
            existing_node = session.query(PassiveTreeNode).filter_by(node_id=node["id"]).first()
            if existing_node:
                continue

            pn = PassiveTreeNode(
                node_id=node["id"],
                name=node.get("name"),
                node_type=node.get("type", "normal"),
                position_x=node.get("x", 0),
                position_y=node.get("y", 0),
                stat_bonuses=node.get("stats", []),
                is_keystone=node.get("type") == "keystone",
                is_notable=node.get("type") == "notable",
                is_jewel_socket=node.get("is_jewel_socket", False) or node.get("type") == "socket",
                ascendancy_class=node.get("class_only"),
                connections=[],
                icon=node.get("icon"),
            )
            session.add(pn)
            nodes_added += 1

        session.commit()
    print(f"[SEED] Added {nodes_added} passive tree nodes")


def seed_skill_gems(force=False):
    """Seed skill_gems from skill_gems.json."""
    from models.skill import SkillGem
    from sqlalchemy import text

    gems_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "world_data", "skills", "skill_gems.json")
    if not os.path.exists(gems_path):
        print(f"[SEED] skill_gems.json not found at {gems_path}, skipping")
        return

    with open(gems_path, "r") as f:
        data = json.load(f)

    all_gems = (
        data.get("support_gems", []) +
        data.get("auras", []) +
        data.get("curses", []) +
        data.get("movement_gems", []) +
        data.get("minion_gems", []) +
        data.get("special_gems", [])
    )

    print(f"[SEED] Seeding {len(all_gems)} skill gems (level 1 only)...")

    with db.engine.connect() as conn:
        result = conn.execute(text("SELECT COUNT(*) FROM skill_gems"))
        existing = result.fetchone()[0]
    if existing > 0 and not force:
        print(f"[SEED] skill_gems already has {existing} rows. Use --force to reseed.")
        return

    if force and existing > 0:
        print(f"[SEED] Force reseed: deleting {existing} existing gems...")
        with db.engine.connect() as conn:
            conn.execute(text("DELETE FROM skill_gems"))
            conn.commit()

    gems_added = 0
    with db.session_context() as session:
        seen = set()
        for gem in all_gems:
            if gem["level"] != 1:
                continue
            gid = gem["id"]
            if gid in seen:
                continue
            seen.add(gid)

            sg = SkillGem(
                name=gem["name"],
                gem_type=gem["gem_type"],
                gem_class=gem.get("tag"),
                level=gem.get("level", 1),
                max_level=gem.get("max_level", 20),
                required_level=gem.get("required_level", 1),
                required_str=gem.get("required_str", 0),
                required_dex=gem.get("required_dex", 0),
                required_int=gem.get("required_int", 0),
                mana_cost=gem.get("mana_cost", 0),
                cooldown=gem.get("cooldown", 0),
                cast_time=gem.get("cast_time", 0),
                damage_effectiveness=gem.get("damage_effectiveness", 0),
                description=gem.get("description", ""),
                sprite_id=gid,
                is_vaal=gem.get("gem_type") == "vaal",
            )
            session.add(sg)
            gems_added += 1

        session.commit()
    print(f"[SEED] Added {gems_added} skill gems")


def seed_keystones(force=False):
    """Seed keystones from keystone_nodes.json."""
    from sqlalchemy import text

    ks_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "world_data", "skills", "keystone_nodes.json")
    if not os.path.exists(ks_path):
        print(f"[SEED] keystone_nodes.json not found, skipping (keystones embedded in passive tree)")
        return

    print(f"[SEED] Keystone data loaded (stored in passive_tree.json)")


def seed_all(force=False):
    """Run all seeders."""
    print("=" * 50)
    print("[SEED] Starting database seeding...")
    print("=" * 50)

    seed_passive_tree(force)
    seed_skill_gems(force)
    seed_keystones(force)

    print("=" * 50)
    print("[SEED] Seeding complete!")
    print("=" * 50)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed Aethermoor database")
    parser.add_argument("--force", "-f", action="store_true", help="Force reseed (delete existing data first)")
    args = parser.parse_args()

    seed_all(force=args.force)