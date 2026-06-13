using Microsoft.Xna.Framework;
using System.Collections.Generic;

namespace FallenEmpire.Client.World
{
    public class WorldManager
    {
        private static WorldManager? _instance;
        public static WorldManager Instance => _instance ??= new WorldManager();

        public List<Biome> Biomes { get; set; } = new();
        public Biome? CurrentBiome { get; set; }
        public string CurrentZone { get; set; } = "Tutorial";
        public float WorldTime { get; set; }
        public bool IsDaytime { get; set; } = true;

        private Dictionary<string, Zone> _zones = new();

        public WorldManager()
        {
            LoadBiomes();
            LoadZones();
        }

        private void LoadBiomes()
        {
            Biomes.Add(new Biome { Id = "verdant_glades", Name = "Verdant Glades", Position = new Vector2(0, 0), LevelRange = 1, ElderGod = "Malorn" });
            Biomes.Add(new Biome { Id = "crimson_wastes", Name = "Crimson Wastes", Position = new Vector2(1000, 0), LevelRange = 15, ElderGod = "Velthar" });
            Biomes.Add(new Biome { Id = "frosthold", Name = "Frosthold", Position = new Vector2(2000, 0), LevelRange = 30, ElderGod = "Korthan" });
        }

        private void LoadZones()
        {
            _zones["tutorial"] = new Zone { Id = "tutorial", Name = "Training Grounds", BiomeId = "verdant_glades", LevelRange = "1-5" };
            _zones["forest"] = new Zone { Id = "forest", Name = "Verdant Forest", BiomeId = "verdant_glades", LevelRange = "5-15" };
        }

        public Zone? GetZone(string zoneId)
        {
            return _zones.TryGetValue(zoneId, out var zone) ? zone : null;
        }

        public void Update(GameTime gameTime)
        {
            WorldTime += (float)gameTime.ElapsedGameTime.TotalSeconds;
            if (WorldTime >= 1440) WorldTime = 0;
            IsDaytime = WorldTime >= 360 && WorldTime < 1080;
        }
    }

    public class Zone
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string BiomeId { get; set; } = "";
        public string LevelRange { get; set; } = "";
        public Vector2 SpawnPoint { get; set; }
    }
}
