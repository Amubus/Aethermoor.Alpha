"""
Aethermoor - Navigation Engine

Map system, waypoint management, pathfinding (A* algorithm),
exploration tracking, fast travel system, and search.
"""

import heapq
import math
from typing import Dict, List, Optional, Tuple, Set
from utils.helpers import distance, manhattan_distance


class NavigationSystem:
    """
    Handles all navigation-related functionality.
    """

    def __init__(self):
        self.waypoints: Dict[str, dict] = {}  # zone_id -> waypoint data
        self.zone_connections: Dict[str, List[str]] = {}  # zone_id -> connected zones
        self.exploration_maps: Dict[int, dict] = {}  # character_id -> map data

    def register_zone(self, zone_id: str, connections: List[str],
                      waypoints: List[dict] = None):
        """Register a zone with its connections and waypoints."""
        self.zone_connections[zone_id] = connections
        if waypoints:
            for wp in waypoints:
                self.waypoints[f"{zone_id}:{wp['id']}"] = {
                    "zone_id": zone_id,
                    "id": wp["id"],
                    "name": wp.get("name", f"Waypoint {wp['id']}"),
                    "position_x": wp.get("position_x", 0),
                    "position_y": wp.get("position_y", 0),
                }

    def find_path_astar(self, start: Tuple[float, float],
                        goal: Tuple[float, float],
                        obstacles: Set[Tuple[int, int]] = None,
                        grid_width: int = 200,
                        grid_height: int = 200) -> Optional[List[Tuple[float, float]]]:
        """
        A* pathfinding algorithm.
        
        Args:
            start: Starting position (x, y)
            goal: Goal position (x, y)
            obstacles: Set of blocked grid positions
            grid_width: Width of the navigation grid
            grid_height: Height of the navigation grid
        
        Returns:
            List of positions forming the path, or None if no path exists
        """
        if obstacles is None:
            obstacles = set()
        
        # Convert to grid coordinates
        start_node = (int(start[0]), int(start[1]))
        goal_node = (int(goal[0]), int(goal[1]))
        
        if start_node == goal_node:
            return [start]
        
        # A* implementation
        open_set = [(0, start_node)]
        came_from = {}
        g_score = {start_node: 0}
        f_score = {start_node: manhattan_distance(start_node[0], start_node[1],
                                                     goal_node[0], goal_node[1])}
        
        directions = [(0, 1), (0, -1), (1, 0), (-1, 0),
                      (1, 1), (1, -1), (-1, 1), (-1, -1)]
        
        while open_set:
            _, current = heapq.heappop(open_set)
            
            if current == goal_node:
                # Reconstruct path
                path = [current]
                while current in came_from:
                    current = came_from[current]
                    path.append(current)
                path.reverse()
                return [(float(x), float(y)) for x, y in path]
            
            for dx, dy in directions:
                neighbor = (current[0] + dx, current[1] + dy)
                
                # Check bounds
                if not (0 <= neighbor[0] < grid_width and 0 <= neighbor[1] < grid_height):
                    continue
                
                # Check obstacles
                if neighbor in obstacles:
                    continue
                
                # Diagonal movement cost
                move_cost = 1.414 if dx != 0 and dy != 0 else 1.0
                
                tentative_g = g_score[current] + move_cost
                
                if tentative_g < g_score.get(neighbor, float("inf")):
                    came_from[neighbor] = current
                    g_score[neighbor] = tentative_g
                    f = tentative_g + manhattan_distance(
                        neighbor[0], neighbor[1], goal_node[0], goal_node[1]
                    )
                    f_score[neighbor] = f
                    heapq.heappush(open_set, (f, neighbor))
        
        return None  # No path found

    def get_available_waypoints(self, character_id: int,
                                 unlocked_waypoints: List[dict]) -> List[dict]:
        """Get all unlocked waypoints for a character."""
        return unlocked_waypoints

    def calculate_fast_travel_cost(self, from_wp: dict, to_wp: dict) -> dict:
        """
        Calculate the cost of fast travel between two waypoints.
        Cost is based on distance and level disparity.
        """
        dist = distance(
            from_wp.get("position_x", 0), from_wp.get("position_y", 0),
            to_wp.get("position_x", 0), to_wp.get("position_y", 0),
        )
        
        gold_cost = max(10, int(dist * 0.5))
        time_cost = max(5, int(dist * 0.1))  # seconds
        
        return {
            "gold_cost": gold_cost,
            "time_cost": time_cost,
            "distance": round(dist, 1),
            "from": from_wp.get("name", "Unknown"),
            "to": to_wp.get("name", "Unknown"),
        }

    def search_zones(self, query: str, character_level: int = None) -> List[dict]:
        """
        Search for zones by name.
        """
        results = []
        query_lower = query.lower()
        
        for zone_id, connections in self.zone_connections.items():
            if query_lower in zone_id.lower():
                results.append({
                    "zone_id": zone_id,
                    "connections": connections,
                })
        
        return results

    def update_exploration(self, character_id: int, zone_id: str,
                           position: Tuple[float, float],
                           radius: float = 10.0) -> dict:
        """
        Update exploration map for a character.
        Reveals areas around the character's position.
        """
        if character_id not in self.exploration_maps:
            self.exploration_maps[character_id] = {
                "revealed_areas": {},
                "total_explored": 0,
            }
        
        char_map = self.exploration_maps[character_id]
        zone_key = f"{zone_id}"
        
        if zone_key not in char_map["revealed_areas"]:
            char_map["revealed_areas"][zone_key] = []
        
        # Reveal area around position
        char_map["revealed_areas"][zone_key].append({
            "center_x": position[0],
            "center_y": position[1],
            "radius": radius,
        })
        
        return char_map


# Global navigation instance
navigation = NavigationSystem()
