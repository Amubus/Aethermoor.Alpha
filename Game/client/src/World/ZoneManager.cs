using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;

namespace FallenEmpire.Client.World;

public class GameZoneManager
{
    private static GameZoneManager? _instance;
    public static GameZoneManager Instance => _instance ??= new GameZoneManager();

    private readonly Dictionary<string, GameZone> _zones = new();
    private readonly Dictionary<string, WorldNode> _worldMap = new();
    private bool _initialized;

    public IReadOnlyDictionary<string, GameZone> Zones => _zones;
    public IReadOnlyDictionary<string, WorldNode> WorldMap => _worldMap;

    private GameZoneManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        GenerateAllZones();
        GenerateWorldMap();
        _initialized = true;
    }

    private void GenerateAllZones()
    {
        _zones["verdant_grove"] = CreateZone("Verdant Grove", "verdant_grove", "The Verdant Grove", 
            new Rectangle(0, 0, 2000, 2000), 1, "Elder Druid Malachar",
            new Vector2(1000, 1000), new Vector2(1000, 1800),
            new List<WorldObject>
            {
                new() { Id = "town_timberfall", Type = ObjectType.Town, Position = new Vector2(1000, 1200), Name = "Timberfall", Size = new Vector2(200, 200) },
                new() { Id = "shop_weapons_1", Type = ObjectType.Shop, Position = new Vector2(950, 1150), Name = "IronForge Armory", Size = new Vector2(40, 40) },
                new() { Id = "shop_armor_1", Type = ObjectType.Shop, Position = new Vector2(1050, 1150), Name = "Dragon Scale Armor", Size = new Vector2(40, 40) },
                new() { Id = "shop_potions_1", Type = ObjectType.Shop, Position = new Vector2(1000, 1100), Name = "Elixir of Life", Size = new Vector2(40, 40) },
                new() { Id = "npc_druid_1", Type = ObjectType.NPC, Position = new Vector2(1100, 1300), Name = "Elder Druid Malachar" },
                new() { Id = "npc_quest_1", Type = ObjectType.NPC, Position = new Vector2(900, 1400), Name = "Apprentice Rowan" },
                new() { Id = "waypoint_1", Type = ObjectType.Waypoint, Position = new Vector2(1050, 1250), Name = "Timberfall Waypoint" },
                new() { Id = "shrine_1", Type = ObjectType.Shrine, Position = new Vector2(1200, 1100), Name = "Shrine of Nature" },
                new() { Id = "spawn_1", Type = ObjectType.SpawnPoint, Position = new Vector2(1000, 1800), Name = "Main Spawn" },
                new() { Id = "portal_1", Type = ObjectType.Portal, Position = new Vector2(800, 1000), Name = "To Crimson Wastes" }
            });

        _zones["crimson_wastes"] = CreateZone("Crimson Wastes", "crimson_wastes", "The Scorched Wasteland",
            new Rectangle(0, 0, 2500, 2500), 5, "Molten King Urgoth",
            new Vector2(1250, 1250), new Vector2(1250, 2300),
            new List<WorldObject>
            {
                new() { Id = "town_ashenvale", Type = ObjectType.Town, Position = new Vector2(1250, 1500), Name = "Ashenvale", Size = new Vector2(250, 200) },
                new() { Id = "shop_weapons_2", Type = ObjectType.Shop, Position = new Vector2(1200, 1450), Name = "Ember Steel Works", Size = new Vector2(40, 40) },
                new() { Id = "shop_fire_1", Type = ObjectType.Shop, Position = new Vector2(1300, 1450), Name = "Pyromancer's Cache", Size = new Vector2(40, 40) },
                new() { Id = "npc_warlord", Type = ObjectType.NPC, Position = new Vector2(1350, 1600), Name = "Warlord Korgath" },
                new() { Id = "waypoint_2", Type = ObjectType.Waypoint, Position = new Vector2(1250, 1550), Name = "Ashenvale Waypoint" },
                new() { Id = "shrine_2", Type = ObjectType.Shrine, Position = new Vector2(1100, 1400), Name = "Shrine of Fire" },
                new() { Id = "spawn_2", Type = ObjectType.SpawnPoint, Position = new Vector2(1250, 2300), Name = "Main Spawn" },
                new() { Id = "boss_1", Type = ObjectType.BossSpawn, Position = new Vector2(2000, 2000), Name = "Molten King Urgoth" },
                new() { Id = "portal_2", Type = ObjectType.Portal, Position = new Vector2(1800, 1250), Name = "To Verdant Grove" }
            });

        _zones["frosthold"] = CreateZone("Frosthold", "frosthold", "The Frozen Citadel",
            new Rectangle(0, 0, 2200, 2200), 10, "Ice Queen Seraphina",
            new Vector2(1100, 1100), new Vector2(1100, 2000),
            new List<WorldObject>
            {
                new() { Id = "town_icepoint", Type = ObjectType.Town, Position = new Vector2(1100, 1300), Name = "Icepoint", Size = new Vector2(220, 180) },
                new() { Id = "shop_frost_1", Type = ObjectType.Shop, Position = new Vector2(1050, 1250), Name = "Frostbitten Gear", Size = new Vector2(40, 40) },
                new() { Id = "shop_gems_1", Type = ObjectType.Shop, Position = new Vector2(1150, 1250), Name = "Crystal Gems", Size = new Vector2(40, 40) },
                new() { Id = "npc_queen", Type = ObjectType.NPC, Position = new Vector2(1100, 1450), Name = "Ice Queen Seraphina" },
                new() { Id = "waypoint_3", Type = ObjectType.Waypoint, Position = new Vector2(1100, 1350), Name = "Icepoint Waypoint" },
                new() { Id = "shrine_3", Type = ObjectType.Shrine, Position = new Vector2(950, 1200), Name = "Shrine of Ice" },
                new() { Id = "spawn_3", Type = ObjectType.SpawnPoint, Position = new Vector2(1100, 2000), Name = "Main Spawn" },
                new() { Id = "boss_2", Type = ObjectType.BossSpawn, Position = new Vector2(1800, 1800), Name = "Ice Queen Seraphina" }
            });

        _zones["shadowfen"] = CreateZone("Shadowfen", "shadowfen", "The Poisoned Marshlands",
            new Rectangle(0, 0, 1800, 1800), 15, "Swamp Lord Vexis",
            new Vector2(900, 900), new Vector2(900, 1600),
            new List<WorldObject>
            {
                new() { Id = "town_mirehaven", Type = ObjectType.Town, Position = new Vector2(900, 1100), Name = "Mirehaven", Size = new Vector2(180, 150) },
                new() { Id = "shop_poison_1", Type = ObjectType.Shop, Position = new Vector2(850, 1050), Name = "Venom Supply", Size = new Vector2(40, 40) },
                new() { Id = "shop_enchant_1", Type = ObjectType.Shop, Position = new Vector2(950, 1050), Name = "Mire Enchantments", Size = new Vector2(40, 40) },
                new() { Id = "npc_witch", Type = ObjectType.NPC, Position = new Vector2(1000, 1200), Name = "Witch Morvya" },
                new() { Id = "waypoint_4", Type = ObjectType.Waypoint, Position = new Vector2(900, 1150), Name = "Mirehaven Waypoint" },
                new() { Id = "shrine_4", Type = ObjectType.Shrine, Position = new Vector2(750, 1000), Name = "Shrine of Poison" },
                new() { Id = "spawn_4", Type = ObjectType.SpawnPoint, Position = new Vector2(900, 1600), Name = "Main Spawn" }
            });

        _zones["emberpeak"] = CreateZone("Emberpeak", "emberpeak", "Volcanic Mountain Range",
            new Rectangle(0, 0, 2400, 2800), 20, "Volcano God Pyrathos",
            new Vector2(1200, 1400), new Vector2(1200, 2600),
            new List<WorldObject>
            {
                new() { Id = "town_cinderfall", Type = ObjectType.Town, Position = new Vector2(1200, 1600), Name = "Cinderfall", Size = new Vector2(200, 180) },
                new() { Id = "shop_volcanic", Type = ObjectType.Shop, Position = new Vector2(1150, 1550), Name = "Volcanic Trade", Size = new Vector2(40, 40) },
                new() { Id = "npc_priest", Type = ObjectType.NPC, Position = new Vector2(1300, 1700), Name = "Fire Priest Ignatius" },
                new() { Id = "waypoint_5", Type = ObjectType.Waypoint, Position = new Vector2(1200, 1650), Name = "Cinderfall Waypoint" },
                new() { Id = "spawn_5", Type = ObjectType.SpawnPoint, Position = new Vector2(1200, 2600), Name = "Main Spawn" },
                new() { Id = "boss_3", Type = ObjectType.BossSpawn, Position = new Vector2(2000, 2200), Name = "Volcano God Pyrathos" }
            });

        _zones["abyssal_void"] = CreateZone("Abyssal Void", "abyssal_void", "The Dark Dimension",
            new Rectangle(0, 0, 3000, 3000), 25, "Void Emperor Nerathis",
            new Vector2(1500, 1500), new Vector2(1500, 2800),
            new List<WorldObject>
            {
                new() { Id = "town_shadowpoint", Type = ObjectType.Town, Position = new Vector2(1500, 1800), Name = "Shadowpoint", Size = new Vector2(220, 180) },
                new() { Id = "shop_dark", Type = ObjectType.Shop, Position = new Vector2(1450, 1750), Name = "Dark Artifacts", Size = new Vector2(40, 40) },
                new() { Id = "npc_voidsage", Type = ObjectType.NPC, Position = new Vector2(1600, 1900), Name = "Void Sage Nerathis" },
                new() { Id = "waypoint_6", Type = ObjectType.Waypoint, Position = new Vector2(1500, 1850), Name = "Shadowpoint Waypoint" },
                new() { Id = "shrine_6", Type = ObjectType.Shrine, Position = new Vector2(1300, 1700), Name = "Shrine of Void" },
                new() { Id = "spawn_6", Type = ObjectType.SpawnPoint, Position = new Vector2(1500, 2800), Name = "Main Spawn" }
            });

        _zones["crystal_caverns"] = CreateZone("Crystal Caverns", "crystal_caverns", "The Crystalline Depths",
            new Rectangle(0, 0, 1600, 1600), 30, "Crystal Titan Auraxis",
            new Vector2(800, 800), new Vector2(800, 1400),
            new List<WorldObject>
            {
                new() { Id = "town_crystalmine", Type = ObjectType.Town, Position = new Vector2(800, 1000), Name = "Crystal Mine", Size = new Vector2(160, 120) },
                new() { Id = "shop_mineral", Type = ObjectType.Shop, Position = new Vector2(750, 950), Name = "Mineral Exchange", Size = new Vector2(40, 40) },
                new() { Id = "npc_minemaster", Type = ObjectType.NPC, Position = new Vector2(900, 1100), Name = "Mine Master Gorrin" },
                new() { Id = "waypoint_7", Type = ObjectType.Waypoint, Position = new Vector2(800, 1050), Name = "Crystal Waypoint" },
                new() { Id = "spawn_7", Type = ObjectType.SpawnPoint, Position = new Vector2(800, 1400), Name = "Main Spawn" }
            });

        _zones["blighted_moor"] = CreateZone("Blighted Moor", "blighted_moor", "The Corrupted Heath",
            new Rectangle(0, 0, 1900, 1900), 35, "Plague Lord Fester",
            new Vector2(950, 950), new Vector2(950, 1700),
            new List<WorldObject>
            {
                new() { Id = "town_plaguehaven", Type = ObjectType.Town, Position = new Vector2(950, 1150), Name = "Plaguehaven", Size = new Vector2(170, 140) },
                new() { Id = "shop_plague", Type = ObjectType.Shop, Position = new Vector2(900, 1100), Name = "Plague Supplies", Size = new Vector2(40, 40) },
                new() { Id = "npc_alchemist", Type = ObjectType.NPC, Position = new Vector2(1050, 1250), Name = "Alchemist Vexis" },
                new() { Id = "waypoint_8", Type = ObjectType.Waypoint, Position = new Vector2(950, 1200), Name = "Plaguehaven Waypoint" },
                new() { Id = "spawn_8", Type = ObjectType.SpawnPoint, Position = new Vector2(950, 1700), Name = "Main Spawn" }
            });

        _zones["iron_bastion"] = CreateZone("Iron Bastion", "iron_bastion", "The fortified Stronghold",
            new Rectangle(0, 0, 2100, 2100), 40, "Iron Lord Valdris",
            new Vector2(1050, 1050), new Vector2(1050, 1900),
            new List<WorldObject>
            {
                new() { Id = "town_steelforged", Type = ObjectType.Town, Position = new Vector2(1050, 1300), Name = "Steelforged", Size = new Vector2(200, 200) },
                new() { Id = "shop_blacksmith", Type = ObjectType.Shop, Position = new Vector2(1000, 1250), Name = "Master Blacksmith", Size = new Vector2(40, 40) },
                new() { Id = "shop_runes", Type = ObjectType.Shop, Position = new Vector2(1100, 1250), Name = "Rune Forge", Size = new Vector2(40, 40) },
                new() { Id = "npc_lord", Type = ObjectType.NPC, Position = new Vector2(1150, 1400), Name = "Iron Lord Valdris" },
                new() { Id = "waypoint_9", Type = ObjectType.Waypoint, Position = new Vector2(1050, 1350), Name = "Steelforged Waypoint" },
                new() { Id = "spawn_9", Type = ObjectType.SpawnPoint, Position = new Vector2(1050, 1900), Name = "Main Spawn" }
            });

        _zones["sunken_temple"] = CreateZone("Sunken Temple", "sunken_temple", "Underwater Ruins",
            new Rectangle(0, 0, 2300, 2300), 45, "Oceanid Tethys",
            new Vector2(1150, 1150), new Vector2(1150, 2100),
            new List<WorldObject>
            {
                new() { Id = "town_aquapolis", Type = ObjectType.Town, Position = new Vector2(1150, 1400), Name = "Aquapolis", Size = new Vector2(200, 180) },
                new() { Id = "shop_treasure", Type = ObjectType.Shop, Position = new Vector2(1100, 1350), Name = "Treasure Trove", Size = new Vector2(40, 40) },
                new() { Id = "shop_fish", Type = ObjectType.Shop, Position = new Vector2(1200, 1350), Name = "Marine Supplies", Size = new Vector2(40, 40) },
                new() { Id = "npc_priestess", Type = ObjectType.NPC, Position = new Vector2(1250, 1500), Name = "Priestess Tethys" },
                new() { Id = "waypoint_10", Type = ObjectType.Waypoint, Position = new Vector2(1150, 1450), Name = "Aquapolis Waypoint" },
                new() { Id = "spawn_10", Type = ObjectType.SpawnPoint, Position = new Vector2(1150, 2100), Name = "Main Spawn" }
            });

        _zones["corrupted_nexus"] = CreateZone("Corrupted Nexus", "corrupted_nexus", "The Evil Core",
            new Rectangle(0, 0, 2800, 2800), 50, "Corruption Lord Malakor",
            new Vector2(1400, 1400), new Vector2(1400, 2600),
            new List<WorldObject>
            {
                new() { Id = "town_nexus_outpost", Type = ObjectType.Town, Position = new Vector2(1400, 1700), Name = "Nexus Outpost", Size = new Vector2(180, 150) },
                new() { Id = "shop_corrupted", Type = ObjectType.Shop, Position = new Vector2(1350, 1650), Name = "Corrupted Goods", Size = new Vector2(40, 40) },
                new() { Id = "npc_watcher", Type = ObjectType.NPC, Position = new Vector2(1500, 1800), Name = "The Watcher" },
                new() { Id = "waypoint_11", Type = ObjectType.Waypoint, Position = new Vector2(1400, 1750), Name = "Nexus Waypoint" },
                new() { Id = "spawn_11", Type = ObjectType.SpawnPoint, Position = new Vector2(1400, 2600), Name = "Main Spawn" }
            });

        _zones["ancient_catacombs"] = CreateZone("Ancient Catacombs", "ancient_catacombs", "The Buried Kingdom",
            new Rectangle(0, 0, 2000, 2000), 55, "Lich King Morvius",
            new Vector2(1000, 1000), new Vector2(1000, 1800),
            new List<WorldObject>
            {
                new() { Id = "town_gravehold", Type = ObjectType.Town, Position = new Vector2(1000, 1200), Name = "Gravehold", Size = new Vector2(180, 150) },
                new() { Id = "shop_necro", Type = ObjectType.Shop, Position = new Vector2(950, 1150), Name = "Necromancer's Sanctum", Size = new Vector2(40, 40) },
                new() { Id = "shop_cursed", Type = ObjectType.Shop, Position = new Vector2(1050, 1150), Name = "Cursed Relics", Size = new Vector2(40, 40) },
                new() { Id = "npc_lich", Type = ObjectType.NPC, Position = new Vector2(1100, 1300), Name = "Lich King Morvius" },
                new() { Id = "waypoint_12", Type = ObjectType.Waypoint, Position = new Vector2(1000, 1250), Name = "Gravehold Waypoint" },
                new() { Id = "spawn_12", Type = ObjectType.SpawnPoint, Position = new Vector2(1000, 1800), Name = "Main Spawn" }
            });

        _zones["celestial_reach"] = CreateZone("Celestial Reach", "celestial_reach", "The Divine Realm",
            new Rectangle(0, 0, 3200, 3200), 60, "Celestial Architect Aetherion",
            new Vector2(1600, 1600), new Vector2(1600, 3000),
            new List<WorldObject>
            {
                new() { Id = "town_aetheria", Type = ObjectType.Town, Position = new Vector2(1600, 1900), Name = "Aetheria", Size = new Vector2(250, 200) },
                new() { Id = "shop_divine", Type = ObjectType.Shop, Position = new Vector2(1550, 1850), Name = "Divine Emporium", Size = new Vector2(40, 40) },
                new() { Id = "shop_celestial", Type = ObjectType.Shop, Position = new Vector2(1650, 1850), Name = "Celestial Artifacts", Size = new Vector2(40, 40) },
                new() { Id = "npc_architect", Type = ObjectType.NPC, Position = new Vector2(1700, 2000), Name = "Aetherion the Architect" },
                new() { Id = "waypoint_13", Type = ObjectType.Waypoint, Position = new Vector2(1600, 1950), Name = "Aetheria Waypoint" },
                new() { Id = "shrine_13", Type = ObjectType.Shrine, Position = new Vector2(1400, 1800), Name = "Celestial Shrine" },
                new() { Id = "spawn_13", Type = ObjectType.SpawnPoint, Position = new Vector2(1600, 3000), Name = "Main Spawn" },
                new() { Id = "town_portal", Type = ObjectType.TownPortal, Position = new Vector2(1800, 1800), Name = "Town Portal Hub" }
            });
    }

    private GameZone CreateZone(string name, string id, string description, Rectangle bounds, int level, string boss, Vector2 townPosition, Vector2 spawnPosition, List<WorldObject> objects)
    {
        return new GameZone
        {
            Name = name,
            Id = id,
            Description = description,
            Bounds = bounds,
            Level = level,
            BossName = boss,
            TownPosition = townPosition,
            SpawnPosition = spawnPosition,
            Objects = objects,
            ObjectsByType = new Dictionary<ObjectType, List<WorldObject>>()
        };
    }

    private void GenerateWorldMap()
    {
        _worldMap["verdant_grove"] = new WorldNode
        {
            ZoneId = "verdant_grove",
            Position = new Vector2(300, 300),
            Connections = new List<string> { "crimson_wastes", "frosthold" },
            IsDiscovered = true
        };
        _worldMap["crimson_wastes"] = new WorldNode
        {
            ZoneId = "crimson_wastes",
            Position = new Vector2(450, 250),
            Connections = new List<string> { "verdant_grove", "emberpeak" },
            IsDiscovered = true
        };
        _worldMap["frosthold"] = new WorldNode
        {
            ZoneId = "frosthold",
            Position = new Vector2(200, 250),
            Connections = new List<string> { "verdant_grove", "shadowfen" },
            IsDiscovered = true
        };
        _worldMap["shadowfen"] = new WorldNode
        {
            ZoneId = "shadowfen",
            Position = new Vector2(150, 400),
            Connections = new List<string> { "frosthold", "blighted_moor" },
            IsDiscovered = false
        };
        _worldMap["emberpeak"] = new WorldNode
        {
            ZoneId = "emberpeak",
            Position = new Vector2(550, 350),
            Connections = new List<string> { "crimson_wastes", "abyssal_void" },
            IsDiscovered = false
        };
        _worldMap["abyssal_void"] = new WorldNode
        {
            ZoneId = "abyssal_void",
            Position = new Vector2(650, 450),
            Connections = new List<string> { "emberpeak", "crystal_caverns" },
            IsDiscovered = false
        };
        _worldMap["crystal_caverns"] = new WorldNode
        {
            ZoneId = "crystal_caverns",
            Position = new Vector2(600, 550),
            Connections = new List<string> { "abyssal_void", "iron_bastion" },
            IsDiscovered = false
        };
        _worldMap["blighted_moor"] = new WorldNode
        {
            ZoneId = "blighted_moor",
            Position = new Vector2(250, 500),
            Connections = new List<string> { "shadowfen", "sunken_temple" },
            IsDiscovered = false
        };
        _worldMap["iron_bastion"] = new WorldNode
        {
            ZoneId = "iron_bastion",
            Position = new Vector2(500, 650),
            Connections = new List<string> { "crystal_caverns", "corrupted_nexus" },
            IsDiscovered = false
        };
        _worldMap["sunken_temple"] = new WorldNode
        {
            ZoneId = "sunken_temple",
            Position = new Vector2(350, 600),
            Connections = new List<string> { "blighted_moor", "ancient_catacombs" },
            IsDiscovered = false
        };
        _worldMap["corrupted_nexus"] = new WorldNode
        {
            ZoneId = "corrupted_nexus",
            Position = new Vector2(650, 750),
            Connections = new List<string> { "iron_bastion", "celestial_reach" },
            IsDiscovered = false
        };
        _worldMap["ancient_catacombs"] = new WorldNode
        {
            ZoneId = "ancient_catacombs",
            Position = new Vector2(450, 700),
            Connections = new List<string> { "sunken_temple", "celestial_reach" },
            IsDiscovered = false
        };
        _worldMap["celestial_reach"] = new WorldNode
        {
            ZoneId = "celestial_reach",
            Position = new Vector2(550, 850),
            Connections = new List<string> { "corrupted_nexus", "ancient_catacombs" },
            IsDiscovered = false,
            IsFinalZone = true
        };
    }

    public GameZone? GetZone(string zoneId) => _zones.TryGetValue(zoneId, out var zone) ? zone : null;
    public WorldNode? GetWorldNode(string zoneId) => _worldMap.TryGetValue(zoneId, out var node) ? node : null;

    public List<WorldObject> GetObjectsInZone(string zoneId, ObjectType type)
    {
        var zone = GetZone(zoneId);
        if (zone == null) return new List<WorldObject>();
        return zone.Objects.FindAll(o => type == ObjectType.All || o.Type == type);
    }

    public WorldObject? GetNearestObject(string zoneId, Vector2 position, ObjectType type)
    {
        var objects = GetObjectsInZone(zoneId, type);
        WorldObject? nearest = null;
        float minDist = float.MaxValue;

        foreach (var obj in objects)
        {
            var dist = Vector2.Distance(position, obj.Position);
            if (dist < minDist)
            {
                minDist = dist;
                nearest = obj;
            }
        }

        return nearest;
    }

    public List<WorldObject> GetObjectsInRadius(string zoneId, Vector2 position, float radius)
    {
        var zone = GetZone(zoneId);
        if (zone == null) return new List<WorldObject>();

        return zone.Objects.FindAll(o => Vector2.Distance(position, o.Position) <= radius);
    }
}

public class GameZone
{
    public string Name { get; set; } = "";
    public string Id { get; set; } = "";
    public string Description { get; set; } = "";
    public Rectangle Bounds { get; set; }
    public int Level { get; set; }
    public string BossName { get; set; } = "";
    public Vector2 TownPosition { get; set; }
    public Vector2 SpawnPosition { get; set; }
    public List<WorldObject> Objects { get; set; } = new();
    public Dictionary<ObjectType, List<WorldObject>> ObjectsByType { get; set; } = new();
}

public class WorldObject
{
    public string Id { get; set; } = "";
    public ObjectType Type { get; set; }
    public Vector2 Position { get; set; }
    public string Name { get; set; } = "";
    public Vector2 Size { get; set; } = new(50, 50);
    public Dictionary<string, string> Metadata { get; set; } = new();
    public bool IsActive { get; set; } = true;
    public float InteractionRadius { get; set; } = 100f;
}

public enum ObjectType { All, Town, Shop, NPC, Waypoint, Shrine, SpawnPoint, BossSpawn, Portal, TownPortal, Chest, Resource, QuestGiver, GuildHall }

public class WorldNode
{
    public string ZoneId { get; set; } = "";
    public Vector2 Position { get; set; }
    public List<string> Connections { get; set; } = new();
    public bool IsDiscovered { get; set; }
    public bool IsFinalZone { get; set; }
    public int RequiredLevel { get; set; }
    public bool IsCompleted { get; set; }
}
