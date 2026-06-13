using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class ZoneManager
    {
        private static ZoneManager? _instance;
        public static ZoneManager Instance => _instance ??= new ZoneManager();

        private Dictionary<string, ZoneData> _zones = new();
        private string _currentZoneId = "verdant_grove";

        public string CurrentZoneId => _currentZoneId;
        public ZoneData? CurrentZone => _zones.TryGetValue(_currentZoneId, out var zone) ? zone : null;

        private ZoneManager() { }

        public void Initialize()
        {
            LoadZones();
            Console.WriteLine($"[ZoneManager] Loaded {_zones.Count} zones");
        }

        private void LoadZones()
        {
            _zones["verdant_grove"] = new ZoneData
            {
                Id = "verdant_grove",
                Name = "Verdant Grove",
                Description = "A peaceful forest clearing with ancient trees and mystical energy.",
                LevelRange = "1-5",
                Biome = "Forest",
                ElderGod = "Mythara",
                Difficulty = Difficulty.Easy,
                EnemyTypes = new List<string> { "cave_rat", "forest_spider", "wild_boar" },
                BossId = "forest_guardian",
                Connections = new List<string> { "crystal_caverns", "sunlit_plains" },
                SafeZone = true,
                VendorAvailable = true,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["crystal_caverns"] = new ZoneData
            {
                Id = "crystal_caverns",
                Name = "Crystal Caverns",
                Description = "Deep underground caves filled with glowing crystals and dangerous creatures.",
                LevelRange = "5-10",
                Biome = "Cave",
                ElderGod = "Zenthis",
                Difficulty = Difficulty.Medium,
                EnemyTypes = new List<string> { "cave_bat", "crystal_golem", "cave_spider" },
                BossId = "crystal_queen",
                Connections = new List<string> { "verdant_grove", "frozen_depths" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["sunlit_plains"] = new ZoneData
            {
                Id = "sunlit_plains",
                Name = "Sunlit Plains",
                Description = "Wide open grasslands bathed in eternal sunlight.",
                LevelRange = "3-8",
                Biome = "Plains",
                ElderGod = "Solari",
                Difficulty = Difficulty.Easy,
                EnemyTypes = new List<string> { "wild_boar", "grass_snake", "plains_eagle" },
                BossId = "solar_stalker",
                Connections = new List<string> { "verdant_grove", "shadow_forest" },
                SafeZone = false,
                VendorAvailable = true,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["shadow_forest"] = new ZoneData
            {
                Id = "shadow_forest",
                Name = "Shadow Forest",
                Description = "A dark and mysterious forest where light barely penetrates the canopy.",
                LevelRange = "8-15",
                Biome = "Forest",
                ElderGod = "Umbran",
                Difficulty = Difficulty.Hard,
                EnemyTypes = new List<string> { "shadow_wolf", "dark_spirit", "forest_spider" },
                BossId = "shadow_lord",
                Connections = new List<string> { "sunlit_plains", "blood_moor" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["blood_moor"] = new ZoneData
            {
                Id = "blood_moor",
                Name = "Blood Moor",
                Description = "A cursed battlefield soaked in ancient blood and dark magic.",
                LevelRange = "15-20",
                Biome = "Swamp",
                ElderGod = "Dravon",
                Difficulty = Difficulty.Hard,
                EnemyTypes = new List<string> { "blood_rat", "curse_spirit", "moor_hound" },
                BossId = "blood_reaper",
                Connections = new List<string> { "shadow_forest", "frozen_depths" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["frozen_depths"] = new ZoneData
            {
                Id = "frozen_depths",
                Name = "Frozen Depths",
                Description = "An icy underworld where the cold never ends and ancient things slumber.",
                LevelRange = "20-25",
                Biome = "Ice",
                ElderGod = "Velthar",
                Difficulty = Difficulty.VeryHard,
                EnemyTypes = new List<string> { "frost_bite", "ice_golem", "frozen_undead" },
                BossId = "ice_wyrm",
                Connections = new List<string> { "crystal_caverns", "blood_moor", "volcanic_heart" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["volcanic_heart"] = new ZoneData
            {
                Id = "volcanic_heart",
                Name = "Volcanic Heart",
                Description = "The molten core of the world where fire and destruction reign.",
                LevelRange = "25-30",
                Biome = "Volcanic",
                ElderGod = "Aetheris",
                Difficulty = Difficulty.VeryHard,
                EnemyTypes = new List<string> { "fire_elemental", "lava_golem", "pyro_sprite" },
                BossId = "flame_serpent",
                Connections = new List<string> { "frozen_depths", "void_reaches" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };

            _zones["void_reaches"] = new ZoneData
            {
                Id = "void_reaches",
                Name = "Void Reaches",
                Description = "The edge of reality where the void bleeds into our world.",
                LevelRange = "30-35",
                Biome = "Void",
                ElderGod = "Velthar",
                Difficulty = Difficulty.Extreme,
                EnemyTypes = new List<string> { "void_specter", "chaos_hound", "null_elemental" },
                BossId = "void_lord",
                Connections = new List<string> { "volcanic_heart" },
                SafeZone = false,
                VendorAvailable = false,
                RespawnPoint = new Vector2(100, 100)
            };
        }

        public ZoneData? GetZone(string zoneId) => _zones.TryGetValue(zoneId, out var zone) ? zone : null;

        public bool CanTravelTo(string fromZoneId, string toZoneId)
        {
            var zone = GetZone(fromZoneId);
            return zone?.Connections.Contains(toZoneId) ?? false;
        }

        public bool TravelTo(string zoneId, PlayerData player)
        {
            var newZone = GetZone(zoneId);
            if (newZone == null) return false;

            if (!CanTravelTo(_currentZoneId, zoneId))
            {
                Console.WriteLine($"[Zone] Cannot travel from {_currentZoneId} to {zoneId}");
                return false;
            }

            _currentZoneId = zoneId;
            player.Position = newZone.RespawnPoint;
            player.CurrentZone = zoneId;

            GameData.QuestManager.Instance.UpdateExploreProgress(zoneId);

            Console.WriteLine($"[Zone] Traveled to: {newZone.Name}");
            return true;
        }

        public List<ZoneData> GetConnectedZones() => CurrentZone?.Connections.Select(c => GetZone(c)!)?.Where(z => z != null).ToList()! ?? new List<ZoneData>();

        public int GetZoneLevel(string zoneId) => GetZone(zoneId)?.LevelRange switch
        {
            var r when r?.Contains("-") == true => int.Parse(r.Split('-')[0]),
            _ => 1
        };

        public float GetZoneMultiplier(string zoneId) => GetZone(zoneId)?.Difficulty switch
        {
            Difficulty.Easy => 1.0f,
            Difficulty.Medium => 1.2f,
            Difficulty.Hard => 1.5f,
            Difficulty.VeryHard => 1.8f,
            Difficulty.Extreme => 2.0f,
            _ => 1.0f
        };
    }

    public class ZoneData
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public string LevelRange { get; set; } = "";
        public string Biome { get; set; } = "";
        public string ElderGod { get; set; } = "";
        public Difficulty Difficulty { get; set; }
        public List<string> EnemyTypes { get; set; } = new();
        public string BossId { get; set; } = "";
        public List<string> Connections { get; set; } = new();
        public bool SafeZone { get; set; }
        public bool VendorAvailable { get; set; }
        public Vector2 RespawnPoint { get; set; }
    }

    public enum Difficulty
    {
        Easy,
        Medium,
        Hard,
        VeryHard,
        Extreme
    }
}