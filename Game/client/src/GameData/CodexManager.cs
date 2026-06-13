using System;
using System.Collections.Generic;

namespace FallenEmpire.Client.GameData;

public class CodexEntry
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Category { get; set; } = "";
    public string Content { get; set; } = "";
    public int Tier { get; set; } = 1;
    public List<string> RelatedEntries { get; set; } = new();
}

public class CodexManager
{
    private static CodexManager? _instance;
    public static CodexManager Instance => _instance ??= new CodexManager();

    private Dictionary<string, CodexEntry> _entries = new();
    private Dictionary<string, List<CodexEntry>> _categories = new();
    private bool _initialized;

    private CodexManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        LoadGameplayGuides();
        LoadClassGuides();
        LoadCraftingGuides();
        LoadSystemGuides();
    }

    private void LoadGameplayGuides()
    {
        _entries["getting_started"] = new CodexEntry
        {
            Id = "getting_started",
            Title = "Getting Started",
            Category = "Gameplay Basics",
            Tier = 1,
            Content = "Welcome to The Fallen Empire!\n\n" +
                     "1. Create a character and select your class\n" +
                     "2. Complete the tutorial in Verdant Grove\n" +
                     "3. Equip items and learn skills\n" +
                     "4. Progress through zones to level up\n" +
                     "5. Unlock your subclass at level 30\n\n" +
                     "Controls:\n" +
                     "WASD/Arrows - Move\n" +
                     "Left Click - Attack/Interact\n" +
                     "Right Click - Secondary Skill\n" +
                     "1-9 - Skill Slots\n" +
                     "I - Inventory\n" +
                     "C - Character\n" +
                     "S - Skills\n" +
                     "M - Map\n" +
                     "Esc - Menu"
        };

        _entries["controls"] = new CodexEntry
        {
            Id = "controls",
            Title = "Controls & Interface",
            Category = "Gameplay Basics",
            Tier = 1,
            Content = "Movement: WASD or Arrow Keys\n" +
                     "Attack: Left Mouse Button\n" +
                     "Secondary: Right Mouse Button\n" +
                     "Skill Hotkeys: 1-9\n\n" +
                     "Interface Keys:\n" +
                     "I - Inventory Screen\n" +
                     "C - Character Screen\n" +
                     "S - Skill Tree\n" +
                     "M - World Map\n" +
                     "L - Loot Filter\n" +
                     "P - Party\n" +
                     "G - Guild\n" +
                     "O - Options\n" +
                     "Esc - Pause Menu\n\n" +
                     "Chat: Enter to chat, Tab to switch channels"
        };

        _entries["combat"] = new CodexEntry
        {
            Id = "combat",
            Title = "Combat Basics",
            Category = "Gameplay Basics",
            Tier = 1,
            Content = "Attacking:\n" +
                     "- Approach enemies and left-click to attack\n" +
                     "- Hold attack button for auto-attack\n" +
                     "- Face enemies to hit them\n\n" +
                     "Defensive:\n" +
                     "- Dodge by moving perpendicular\n" +
                     "- Use defensive skills (Right Click)\n" +
                     "- Watch enemy attack patterns\n\n" +
                     "Tips:\n" +
                     "- Kill enemies to gain experience\n" +
                     "- Different classes excel at different combat styles\n" +
                     "- Melee: Get close, tank hits\n" +
                     "- Ranged: Keep distance, kite enemies\n" +
                     "- Caster: Use ranged attacks, watch mana"
        };

        _entries["leveling"] = new CodexEntry
        {
            Id = "leveling",
            Title = "Leveling Up",
            Category = "Gameplay Basics",
            Tier = 1,
            Content = "Experience & Levels:\n" +
                     "- Kill monsters to gain Experience (XP)\n" +
                     "- Complete quests for bonus XP\n" +
                     "- Level 100 is the maximum\n\n" +
                     "Level Up Rewards:\n" +
                     "- +1 Skill Point\n" +
                     "- Increased HP/Mana\n" +
                     "- Stat eligibility increases\n\n" +
                     "Attribute Points:\n" +
                     "- Available = Level + Bonuses\n" +
                     "- Spent on Attributes screen\n" +
                     "- Each attribute provides unique bonuses"
        };

        _entries["inventory"] = new CodexEntry
        {
            Id = "inventory",
            Title = "Inventory System",
            Category = "Gameplay Basics",
            Tier = 1,
            Content = "Inventory Slots:\n" +
                     "- Head, Chest, Legs, Feet, Hands\n" +
                     "- Main Hand, Off Hand, Two-Hand\n" +
                     "- Ring (x2), Amulet, Belt\n" +
                     "- 24 inventory slots\n\n" +
                     "Item Quality:\n" +
                     "Normal (Gray) - No bonuses\n" +
                     "Magic (Blue) - 1-3 bonuses\n" +
                     "Rare (Yellow) - 3-6 bonuses\n" +
                     "Epic (Purple) - 5-8 bonuses\n" +
                     "Legendary (Orange) - 6-10 bonuses\n\n" +
                     "Right-click to equip, drag to organize"
        };
    }

    private void LoadClassGuides()
    {
        _entries["class_overview"] = new CodexEntry
        {
            Id = "class_overview",
            Title = "Class Overview",
            Category = "Classes",
            Tier = 1,
            Content = "14 Classes Available:\n\n" +
                     "Melee DPS:\n" +
                     "- Barbarian: High physical damage\n" +
                     "- Berserker: Burst damage dealer\n" +
                     "- Rogue: Critical strikes\n\n" +
                     "Tanks:\n" +
                     "- Paladin: Hybrid tank\n" +
                     "- Guardian: High defense\n" +
                     "- Templar: Defensive support\n\n" +
                     "Casters:\n" +
                     "- Wizard: Elemental damage\n" +
                     "- Necromancer: Summoner\n" +
                     "- Warlock: Life drain\n\n" +
                     "Hybrid:\n" +
                     "- Ranger: Ranged + pets\n" +
                     "- Monk: Fast melee\n" +
                     "- Druid: Versatile\n" +
                     "- Bard: Support\n" +
                     "- Shaman: Control"
        };

        _entries["subclass_unlock"] = new CodexEntry
        {
            Id = "subclass_unlock",
            Title = "Subclasses & Ascendancies",
            Category = "Classes",
            Tier = 2,
            Content = "Subclasses (Level 30):\n" +
                     "- Each class has 2 unique subclasses\n" +
                     "- Complete a Trial to unlock\n" +
                     "- Provides powerful passive bonuses\n" +
                     "- Alternate skill tree\n\n" +
                     "Ascendancies (Level 70+):\n" +
                     "Exalted: +10 all stats, +15% damage\n" +
                     "Mythic: +15 all stats, +10% crit\n" +
                     "Eternal: +25 all stats, +25% damage\n\n" +
                     "Note: Subclasses can only be unlocked\n" +
                     "after completing the base class Trial."
        };

        _entries["skill_tree_basics"] = new CodexEntry
        {
            Id = "skill_tree_basics",
            Title = "Skill Trees",
            Category = "Classes",
            Tier = 1,
            Content = "Skill Categories:\n" +
                     "Primary: Basic attacks/damage\n" +
                     "Secondary: Defensive/utility\n" +
                     "Utility: Mobility/buffs\n" +
                     "Mastery: High-tier skills\n\n" +
                     "Learning Skills:\n" +
                     "- Skill Points earned per level\n" +
                     "- Prerequisites must be met\n" +
                     "- Some skills have cooldowns\n\n" +
                     "Tips:\n" +
                     "- Max 3 points per active skill\n" +
                     "- Passive skills stack fully\n" +
                     "- Synergy between skills matters"
        };
    }

    private void LoadCraftingGuides()
    {
        _entries["crafting_intro"] = new CodexEntry
        {
            Id = "crafting_intro",
            Title = "Crafting Intro",
            Category = "Crafting",
            Tier = 1,
            Content = "Crafting System:\n" +
                     "- Access via crafting UI (K key)\n" +
                     "- Select recipes from dropdown\n" +
                     "- Requires materials + currency\n\n" +
                     "Materials:\n" +
                     "- Drops from monsters\n" +
                     "- Found in the world\n" +
                     "- Purchased from vendors\n" +
                     "- Crafted from components\n\n" +
                     "Currency Items:\n" +
                     "- Scroll of Wisdom: +20% XP\n" +
                     "- Orb of Alchemy: Upgrade item tier\n" +
                     "- Chaos Orb: Reroll stats\n" +
                     "- Exalted Orb: Add socket\n" +
                     "- Regret Orb: Undo skill point"
        };

        _entries["item_tiers"] = new CodexEntry
        {
            Id = "item_tiers",
            Title = "Item Tiers",
            Category = "Crafting",
            Tier = 1,
            Content = "Item Levels:\n" +
                     "- T1: Level 1-20\n" +
                     "- T2: Level 20-40\n" +
                     "- T3: Level 40-60\n" +
                     "- T4: Level 60-75\n" +
                     "- T5: Level 75-90\n" +
                     "- T6: Level 90-100\n\n" +
                     "Stat Ranges (per tier):\n" +
                     "Normal: 10-20 per stat\n" +
                     "Magic: 20-40 per stat\n" +
                     "Rare: 40-60 per stat\n" +
                     "Epic: 60-80 per stat\n" +
                     "Legendary: 80-100 per stat"
        };
    }

    private void LoadSystemGuides()
    {
        _entries["party_system"] = new CodexEntry
        {
            Id = "party_system",
            Title = "Party System",
            Category = "Multiplayer",
            Tier = 1,
            Content = "Partying Up:\n" +
                     "- Invite with P key or party menu\n" +
                     "- Up to 6 players\n" +
                     "- Shared quest progress\n\n" +
                     "Loot Distribution:\n" +
                     "Free For All: Anyone can grab\n" +
                     "Round Robin: Turn-based selection\n" +
                     "Master Loot: Leader distributes\n" +
                     "Priority: High rolls win\n\n" +
                     "Benefits:\n" +
                     "- XP bonus for party size\n" +
                     "- Shared map discovery\n" +
                     "- Soulbound items can trade within party"
        };

        _entries["guild_system"] = new CodexEntry
        {
            Id = "guild_system",
            Title = "Guild System",
            Category = "Multiplayer",
            Tier = 2,
            Content = "Creating a Guild:\n" +
                     "- Speak to Guild Master in any hub\n" +
                     "- Requires 1000 gold\n" +
                     "- Guild name must be unique\n\n" +
                     "Ranks:\n" +
                     "- Leader: Full permissions\n" +
                     "- Officer: Invite/Kick\n" +
                     "- Member: Standard access\n" +
                     "- Recruit: Limited access\n\n" +
                     "Perks:\n" +
                     "- Guild bank storage\n" +
                     "- Guild skills (buffs)\n" +
                     "- Guild chat\n" +
                     "- Territory control"
        };

        _entries["auction_house"] = new CodexEntry
        {
            Id = "auction_house",
            Title = "Auction House",
            Category = "Multiplayer",
            Tier = 1,
            Content = "Trading Items:\n" +
                     "- Access in every hub city\n" +
                     "- List items for gold\n" +
                     "- Set asking price/duration\n\n" +
                     "Fees:\n" +
                     "- Listing fee: 1 gold\n" +
                     "- Sale commission: 5%\n" +
                     "- Relisting: Free if expired\n\n" +
                     "Tips:\n" +
                     "- Research market prices\n" +
                     "- Time limited auctions\n" +
                     "- Bulk discounts accepted"
        };

        _entries["pvp_guide"] = new CodexEntry
        {
            Id = "pvp_guide",
            Title = "PvP Basics",
            Category = "PvP",
            Tier = 2,
            Content = "PvP Zones:\n" +
                     "- Free-for-all arenas\n" +
                     "- Guild vs Guild zones\n" +
                     "- Capture the flag\n" +
                     "- King of the Hill\n\n" +
                     "PvP Tips:\n" +
                     "- Watch for hostile indicators\n" +
                     "- CC effects work on players\n" +
                     "- Positioning matters\n" +
                     "- Watch opponent buffs\n\n" +
                     "Note: Some zones are safe, others allow PvP"
        };
    }

    public CodexEntry? GetEntry(string id)
    {
        return _entries.TryGetValue(id, out var entry) ? entry : null;
    }

    public List<CodexEntry> GetEntriesByCategory(string category)
    {
        if (_categories.TryGetValue(category, out var list))
            return list;
        
        var result = new List<CodexEntry>();
        foreach (var entry in _entries.Values)
        {
            if (entry.Category.Equals(category, StringComparison.OrdinalIgnoreCase))
                result.Add(entry);
        }
        return result;
    }

    public List<string> GetCategories()
    {
        var result = new List<string>();
        foreach (var entry in _entries.Values)
        {
            if (!result.Contains(entry.Category))
                result.Add(entry.Category);
        }
        return result;
    }

    public List<CodexEntry> GetAllEntries()
    {
        return new List<CodexEntry>(_entries.Values);
    }

    public List<CodexEntry> Search(string query)
    {
        var result = new List<CodexEntry>();
        var lowerQuery = query.ToLower();
        
        foreach (var entry in _entries.Values)
        {
            if (entry.Title.ToLower().Contains(lowerQuery) ||
                entry.Content.ToLower().Contains(lowerQuery) ||
                entry.Category.ToLower().Contains(lowerQuery))
            {
                result.Add(entry);
            }
        }
        
        return result;
    }
}