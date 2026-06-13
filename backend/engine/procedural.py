"""
Aethermoor - Procedural Generation Engine

Seed-based map generation, room template system, connector algorithm,
zone generation, dungeon generation, 100-floor rift generation,
labyrinth generation, hidden room placement, exit placement, and POI placement.

Generation Philosophy:
- Deterministic: Same seed always produces the same map
- Layered: Base layout -> rooms -> connectors -> POIs -> decorations
- Configurable: Parameters control density, size, and complexity
"""

import random
import hashlib
from typing import Dict, List, Optional, Tuple, Set
from utils.helpers import distance, clamp


class ProceduralGenerator:
    """
    Seed-based procedural content generator.
    
    All generation is deterministic based on the seed.
    The same seed will always produce the same output.
    """

    def __init__(self, seed: int):
        self.seed = seed
        self.rng = random.Random(seed)

    @classmethod
    def from_string(cls, seed_string: str) -> "ProceduralGenerator":
        """Create a generator from a string seed."""
        seed_int = int(hashlib.sha256(seed_string.encode()).hexdigest(), 16) % (2 ** 32)
        return cls(seed_int)

    def generate_zone_layout(self, width: int = 200, height: int = 200,
                              room_count: int = 15, min_room_size: int = 8,
                              max_room_size: int = 25) -> dict:
        """
        Generate a zone layout with rooms and connectors.
        
        Returns:
            dict with rooms, connectors, exits, pois, and spawn points
        """
        # Generate rooms
        rooms = self._generate_rooms(width, height, room_count, min_room_size, max_room_size)
        
        # Connect rooms using minimum spanning tree + extra connections
        connectors = self._connect_rooms(rooms)
        
        # Place exit
        exit_pos = self._place_exit(rooms)
        
        # Place POIs (points of interest)
        pois = self._place_pois(rooms, exit_pos)
        
        # Place hidden rooms
        hidden_rooms = self._place_hidden_rooms(rooms, width, height)
        
        # Place spawn point
        spawn = rooms[0]["center"] if rooms else (0, 0)
        
        return {
            "seed": self.seed,
            "width": width,
            "height": height,
            "rooms": rooms,
            "connectors": connectors,
            "exit": exit_pos,
            "pois": pois,
            "hidden_rooms": hidden_rooms,
            "spawn": spawn,
        }

    def _generate_rooms(self, width: int, height: int, count: int,
                        min_size: int, max_size: int) -> List[dict]:
        """Generate non-overlapping rooms."""
        rooms = []
        attempts = 0
        max_attempts = count * 100
        
        while len(rooms) < count and attempts < max_attempts:
            attempts += 1
            
            room_w = self.rng.randint(min_size, max_size)
            room_h = self.rng.randint(min_size, max_size)
            room_x = self.rng.randint(5, width - room_w - 5)
            room_y = self.rng.randint(5, height - room_h - 5)
            
            room = {
                "id": len(rooms),
                "x": room_x,
                "y": room_y,
                "width": room_w,
                "height": room_h,
                "center": (room_x + room_w // 2, room_y + room_h // 2),
                "type": self._determine_room_type(len(rooms)),
            }
            
            # Check for overlap
            if not self._overlaps(room, rooms):
                rooms.append(room)
        
        return rooms

    def _overlaps(self, room: dict, existing_rooms: List[dict], padding: int = 3) -> bool:
        """Check if a room overlaps with any existing rooms."""
        for existing in existing_rooms:
            if (room["x"] - padding < existing["x"] + existing["width"] and
                room["x"] + room["width"] + padding > existing["x"] and
                room["y"] - padding < existing["y"] + existing["height"] and
                room["y"] + room["height"] + padding > existing["y"]):
                return True
        return False

    def _determine_room_type(self, index: int) -> str:
        """Determine the type of a room based on its index."""
        if index == 0:
            return "spawn"
        
        types = ["normal", "normal", "normal", "treasure", "shrine", "trap", "elite"]
        weights = [40, 40, 40, 5, 3, 7, 5]
        
        total = sum(weights)
        r = self.rng.uniform(0, total)
        cumulative = 0
        for room_type, weight in zip(types, weights):
            cumulative += weight
            if r <= cumulative:
                return room_type
        return "normal"

    def _connect_rooms(self, rooms: List[dict]) -> List[dict]:
        """Connect rooms using MST + extra connections for loops."""
        if len(rooms) < 2:
            return []
        
        connectors = []
        connected = {0}
        unconnected = set(range(1, len(rooms)))
        
        # Minimum spanning tree (Prim's algorithm)
        while unconnected:
            best_dist = float("inf")
            best_pair = None
            
            for ci in connected:
                for ui in unconnected:
                    d = distance(
                        rooms[ci]["center"][0], rooms[ci]["center"][1],
                        rooms[ui]["center"][0], rooms[ui]["center"][1]
                    )
                    if d < best_dist:
                        best_dist = d
                        best_pair = (ci, ui)
            
            if best_pair:
                connected.add(best_pair[1])
                unconnected.remove(best_pair[1])
                connectors.append({
                    "from": best_pair[0],
                    "to": best_pair[1],
                    "type": "corridor",
                })
        
        # Add extra connections for loops (20% chance per unconnected pair)
        for i in range(len(rooms)):
            for j in range(i + 1, len(rooms)):
                if self.rng.random() < 0.15:
                    connectors.append({
                        "from": i,
                        "to": j,
                        "type": "corridor",
                    })
        
        return connectors

    def _place_exit(self, rooms: List[dict]) -> dict:
        """Place the zone exit in the furthest room from spawn."""
        if not rooms:
            return {"x": 0, "y": 0}
        
        spawn_center = rooms[0]["center"]
        furthest = max(rooms[1:], key=lambda r: distance(
            spawn_center[0], spawn_center[1],
            r["center"][0], r["center"][1]
        ), default=rooms[0])
        
        return {
            "x": furthest["center"][0],
            "y": furthest["center"][1],
            "room_id": furthest["id"],
        }

    def _place_pois(self, rooms: List[dict], exit_pos: dict) -> List[dict]:
        """Place points of interest (chests, shrines, etc.) in rooms."""
        pois = []
        poi_types = ["chest", "shrine", "altar", "fountain", "waypoint"]
        
        for room in rooms[1:]:  # Skip spawn room
            if room["type"] == "treasure" and self.rng.random() < 0.8:
                pois.append({
                    "type": "chest",
                    "x": room["center"][0] + self.rng.randint(-2, 2),
                    "y": room["center"][1] + self.rng.randint(-2, 2),
                    "room_id": room["id"],
                    "rarity": self.rng.choice(["normal", "magic", "rare"]),
                })
            elif room["type"] == "shrine" and self.rng.random() < 0.6:
                pois.append({
                    "type": "shrine",
                    "x": room["center"][0],
                    "y": room["center"][1],
                    "room_id": room["id"],
                    "effect": self.rng.choice(["damage_boost", "speed_boost", "defense_boost", "xp_boost"]),
                })
            elif self.rng.random() < 0.1:
                pois.append({
                    "type": self.rng.choice(poi_types),
                    "x": room["center"][0] + self.rng.randint(-3, 3),
                    "y": room["center"][1] + self.rng.randint(-3, 3),
                    "room_id": room["id"],
                })
        
        return pois

    def _place_hidden_rooms(self, rooms: List[dict], width: int, height: int) -> List[dict]:
        """Place hidden rooms that are not connected by default."""
        hidden = []
        count = self.rng.randint(1, 3)
        
        for _ in range(count):
            room_w = self.rng.randint(6, 12)
            room_h = self.rng.randint(6, 12)
            room_x = self.rng.randint(5, width - room_w - 5)
            room_y = self.rng.randint(5, height - room_h - 5)
            
            hidden.append({
                "id": f"hidden_{len(hidden)}",
                "x": room_x,
                "y": room_y,
                "width": room_w,
                "height": room_h,
                "center": (room_x + room_w // 2, room_y + room_h // 2),
                "type": self.rng.choice(["treasure", "boss", "lore"]),
                "entrance_type": self.rng.choice(["wall_crack", "hidden_door", "illusion"]),
            })
        
        return hidden

    def generate_dungeon(self, floors: int = 10, base_seed: int = None) -> List[dict]:
        """
        Generate a multi-floor dungeon.
        Each floor gets progressively harder.
        """
        if base_seed is not None:
            self.seed = base_seed
            self.rng = random.Random(base_seed)
        
        dungeon = []
        for floor in range(1, floors + 1):
            floor_seed = self.seed + floor * 1000
            gen = ProceduralGenerator(floor_seed)
            
            # Increase difficulty with floor number
            room_count = 10 + floor * 2
            monster_density = clamp(0.5 + floor * 0.05, 0.5, 2.0)
            
            layout = gen.generate_zone_layout(
                room_count=room_count,
                min_room_size=max(6, 10 - floor // 3),
                max_room_size=max(15, 25 - floor // 2),
            )
            
            layout["floor"] = floor
            layout["monster_density"] = monster_density
            layout["is_final_floor"] = (floor == floors)
            dungeon.append(layout)
        
        return dungeon

    def generate_rift(self, target_floor: int = 100) -> List[dict]:
        """
        Generate a 100-floor rift (endgame content).
        Each floor is a small, dense layout.
        """
        rift = []
        for floor in range(1, target_floor + 1):
            floor_seed = self.seed + floor * 7919  # Use prime for better distribution
            gen = ProceduralGenerator(floor_seed)
            
            layout = gen.generate_zone_layout(
                width=100,
                height=100,
                room_count=5 + min(floor // 10, 10),
                min_room_size=5,
                max_room_size=15,
            )
            
            layout["floor"] = floor
            layout["rift_tier"] = floor // 10
            layout["is_boss_floor"] = (floor % 10 == 0)
            rift.append(layout)
        
        return rift

    def generate_labyrinth(self, difficulty: int = 1) -> dict:
        """
        Generate a labyrinth layout.
        Labyrinths are maze-like with narrow corridors and trap rooms.
        """
        layout = self.generate_zone_layout(
            width=150,
            height=150,
            room_count=20 + difficulty * 5,
            min_room_size=4,
            max_room_size=12,
        )
        
        layout["is_labyrinth"] = True
        layout["difficulty"] = difficulty
        layout["trap_rooms"] = [
            r for r in layout["rooms"] if r["type"] == "trap"
        ]
        layout["trial_rooms"] = [
            r for r in layout["rooms"] if r["type"] in ("elite", "treasure")
        ][:difficulty + 1]
        
        return layout


def generate_zone_seed(zone_id: str, instance_id: int = 0) -> int:
    """Generate a deterministic seed for a zone instance."""
    seed_string = f"{zone_id}:{instance_id}"
    return int(hashlib.sha256(seed_string.encode()).hexdigest(), 16) % (2 ** 32)


def generate_map(zone_id: str, instance_id: int = 0,
                 width: int = 200, height: int = 200) -> dict:
    """
    Convenience function to generate a zone map.
    """
    seed = generate_zone_seed(zone_id, instance_id)
    gen = ProceduralGenerator(seed)
    return gen.generate_zone_layout(width=width, height=height)
