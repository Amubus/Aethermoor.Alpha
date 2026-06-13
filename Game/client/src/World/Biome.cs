using Microsoft.Xna.Framework;

namespace FallenEmpire.Client.World
{
    public class Biome
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public Vector2 Position { get; set; }
        public int LevelRange { get; set; }
        public string ElderGod { get; set; } = "";
        public List<string> MinorDeities { get; set; } = new();
        public List<string> EnemyTypes { get; set; } = new();
        public BiomeWeather Weather { get; set; }
    }

    public enum BiomeWeather
    {
        Clear,
        Rain,
        Snow,
        Fog,
        Storm,
        Ash
    }
}
