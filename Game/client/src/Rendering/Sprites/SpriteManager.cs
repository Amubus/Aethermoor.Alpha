using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.Rendering.Sprites
{
    public class SpriteManager
    {
        private static SpriteManager? _instance;
        public static SpriteManager Instance => _instance ??= new SpriteManager();

        private readonly Dictionary<string, SpriteData> _sprites = new();
        private bool _initialized;

        public bool IsInitialized => _initialized;

        public void Initialize(GraphicsDevice graphicsDevice)
        {
            if (_initialized) return;

            SpriteGenerator.Instance.Initialize(graphicsDevice);
            LoadSpriteDefinitions();
            _initialized = true;
            Console.WriteLine($"[SpriteManager] Initialized with {_sprites.Count} sprites");
        }

        private void LoadSpriteDefinitions()
        {
            _sprites["class_warrior"] = new SpriteData { Name = "class_warrior", Category = "classes", Width = 32, Height = 48 };
            _sprites["class_mage"] = new SpriteData { Name = "class_mage", Category = "classes", Width = 32, Height = 48 };
            _sprites["class_ranger"] = new SpriteData { Name = "class_ranger", Category = "classes", Width = 32, Height = 48 };
            _sprites["class_cleric"] = new SpriteData { Name = "class_cleric", Category = "classes", Width = 32, Height = 48 };

            _sprites["minion_celestial"] = new SpriteData { Name = "minion_celestial", Category = "minions", Width = 24, Height = 24 };
            _sprites["minion_shadow"] = new SpriteData { Name = "minion_shadow", Category = "minions", Width = 24, Height = 24 };
            _sprites["minion_verdant"] = new SpriteData { Name = "minion_verdant", Category = "minions", Width = 24, Height = 24 };
            _sprites["minion_infernal"] = new SpriteData { Name = "minion_infernal", Category = "minions", Width = 24, Height = 24 };
            _sprites["minion_frost"] = new SpriteData { Name = "minion_frost", Category = "minions", Width = 24, Height = 24 };
            _sprites["minion_void"] = new SpriteData { Name = "minion_void", Category = "minions", Width = 24, Height = 24 };

            _sprites["enemy_cave_rat"] = new SpriteData { Name = "enemy_cave_rat", Category = "enemies", Width = 20, Height = 12 };
            _sprites["enemy_venom_spider"] = new SpriteData { Name = "enemy_venom_spider", Category = "enemies", Width = 28, Height = 20 };
            _sprites["enemy_dire_wolf"] = new SpriteData { Name = "enemy_dire_wolf", Category = "enemies", Width = 40, Height = 28 };
            _sprites["enemy_forest_troll"] = new SpriteData { Name = "enemy_forest_troll", Category = "enemies", Width = 36, Height = 44 };
            _sprites["enemy_bone_skeleton"] = new SpriteData { Name = "enemy_bone_skeleton", Category = "enemies", Width = 28, Height = 44 };
            _sprites["enemy_lich"] = new SpriteData { Name = "enemy_lich", Category = "enemies", Width = 32, Height = 48 };
            _sprites["enemy_frost_giant"] = new SpriteData { Name = "enemy_frost_giant", Category = "enemies", Width = 56, Height = 72 };
            _sprites["enemy_fire_elemental"] = new SpriteData { Name = "enemy_fire_elemental", Category = "enemies", Width = 40, Height = 48 };
            _sprites["enemy_boss_ruins"] = new SpriteData { Name = "enemy_boss_ruins", Category = "enemies", Width = 64, Height = 80, IsBoss = true };

            _sprites["npc_vendor"] = new SpriteData { Name = "npc_vendor", Category = "npcs", Width = 28, Height = 40 };
            _sprites["npc_quest"] = new SpriteData { Name = "npc_quest", Category = "npcs", Width = 28, Height = 40 };
            _sprites["npc_smith"] = new SpriteData { Name = "npc_smith", Category = "npcs", Width = 32, Height = 44 };
            _sprites["npc_enchanter"] = new SpriteData { Name = "npc_enchanter", Category = "npcs", Width = 28, Height = 44 };
            _sprites["npc_trainer"] = new SpriteData { Name = "npc_trainer", Category = "npcs", Width = 28, Height = 44 };
            _sprites["npc_guard"] = new SpriteData { Name = "npc_guard", Category = "npcs", Width = 32, Height = 48 };

            _sprites["item_sword"] = new SpriteData { Name = "item_sword", Category = "items", Width = 8, Height = 24 };
            _sprites["item_axe"] = new SpriteData { Name = "item_axe", Category = "items", Width = 12, Height = 24 };
            _sprites["item_staff"] = new SpriteData { Name = "item_staff", Category = "items", Width = 8, Height = 28 };
            _sprites["item_dagger"] = new SpriteData { Name = "item_dagger", Category = "items", Width = 6, Height = 18 };
            _sprites["item_bow"] = new SpriteData { Name = "item_bow", Category = "items", Width = 20, Height = 24 };
            _sprites["item_shield"] = new SpriteData { Name = "item_shield", Category = "items", Width = 20, Height = 24 };
            _sprites["item_helm"] = new SpriteData { Name = "item_helm", Category = "items", Width = 20, Height = 20 };
            _sprites["item_chest"] = new SpriteData { Name = "item_chest", Category = "items", Width = 24, Height = 28 };
            _sprites["item_ring"] = new SpriteData { Name = "item_ring", Category = "items", Width = 12, Height = 12 };
            _sprites["item_amulet"] = new SpriteData { Name = "item_amulet", Category = "items", Width = 16, Height = 20 };
            _sprites["item_potion_health"] = new SpriteData { Name = "item_potion_health", Category = "items", Width = 12, Height = 16 };
            _sprites["item_potion_mana"] = new SpriteData { Name = "item_potion_mana", Category = "items", Width = 12, Height = 16 };
            _sprites["item_gem_red"] = new SpriteData { Name = "item_gem_red", Category = "items", Width = 10, Height = 10 };
            _sprites["item_gem_blue"] = new SpriteData { Name = "item_gem_blue", Category = "items", Width = 10, Height = 10 };
            _sprites["item_gem_green"] = new SpriteData { Name = "item_gem_green", Category = "items", Width = 10, Height = 10 };

            _sprites["tile_grass"] = new SpriteData { Name = "tile_grass", Category = "tiles", Width = 32, Height = 32 };
            _sprites["tile_stone"] = new SpriteData { Name = "tile_stone", Category = "tiles", Width = 32, Height = 32 };
            _sprites["tile_water"] = new SpriteData { Name = "tile_water", Category = "tiles", Width = 32, Height = 32, IsWalkable = false };
            _sprites["tile_sand"] = new SpriteData { Name = "tile_sand", Category = "tiles", Width = 32, Height = 32 };
            _sprites["tile_dirt"] = new SpriteData { Name = "tile_dirt", Category = "tiles", Width = 32, Height = 32 };
            _sprites["tile_wood_floor"] = new SpriteData { Name = "tile_wood_floor", Category = "tiles", Width = 32, Height = 32 };
            _sprites["tile_wall_stone"] = new SpriteData { Name = "tile_wall_stone", Category = "tiles", Width = 32, Height = 32, IsWalkable = false, IsWall = true };

            _sprites["effect_heal"] = new SpriteData { Name = "effect_heal", Category = "effects", Width = 16, Height = 24 };
            _sprites["effect_fire"] = new SpriteData { Name = "effect_fire", Category = "effects", Width = 20, Height = 28 };
            _sprites["effect_ice"] = new SpriteData { Name = "effect_ice", Category = "effects", Width = 20, Height = 24 };
            _sprites["effect_lightning"] = new SpriteData { Name = "effect_lightning", Category = "effects", Width = 12, Height = 32 };
            _sprites["effect_poison"] = new SpriteData { Name = "effect_poison", Category = "effects", Width = 16, Height = 16 };
            _sprites["effect_hit"] = new SpriteData { Name = "effect_hit", Category = "effects", Width = 16, Height = 16 };
        }

        public SpriteData? GetSpriteData(string name) => _sprites.TryGetValue(name, out var data) ? data : null;

        public Texture2D? GetTexture(string name) => SpriteGenerator.Instance.GetSprite(name);

        public IEnumerable<SpriteData> GetSpritesByCategory(string category)
        {
            foreach (var sprite in _sprites.Values)
            {
                if (sprite.Category == category)
                    yield return sprite;
            }
        }

        public IEnumerable<SpriteData> GetAllSprites() => _sprites.Values;
    }

    public class SpriteData
    {
        public string Name { get; set; } = "";
        public string Category { get; set; } = "";
        public int Width { get; set; }
        public int Height { get; set; }
        public bool IsWalkable { get; set; } = true;
        public bool IsWall { get; set; }
        public bool IsBoss { get; set; }
    }
}