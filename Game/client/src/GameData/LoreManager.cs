using System;
using System.Collections.Generic;

namespace FallenEmpire.Client.GameData;

public class LoreEntry
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Category { get; set; } = "";
    public string Content { get; set; } = "";
    public int UnlockLevel { get; set; } = 1;
    public bool IsUnlocked { get; set; } = false;
}

public class FactionData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Allegiance { get; set; } = "";
    public List<string> BonusClasses { get; set; } = new();
    public List<string> Perks { get; set; } = new();
    public List<string> ReputationRanks { get; set; } = new();
}

public class LoreManager
{
    private static LoreManager? _instance;
    public static LoreManager Instance => _instance ??= new LoreManager();

    private Dictionary<string, LoreEntry> _loreEntries = new();
    private Dictionary<string, FactionData> _factions = new();
    private Dictionary<string, string> _factionReputations = new();
    private bool _initialized;

    private LoreManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        LoadStoryLore();
        LoadFactions();
    }

    private void LoadStoryLore()
    {
        _loreEntries["backstory"] = new LoreEntry
        {
            Id = "backstory",
            Title = "The Fall of Aethermoor",
            Category = "Story",
            UnlockLevel = 1,
            Content = "In the Age of Heroes, the realm of Aethermoor thrived under the light of thirteen Elder Gods. " +
                     "Each god ruled a biome, their power maintaining the balance of nature and magic.\n\n" +
                     "But Pride corrupted the gods. The Elder Gods turned on each other in the God Wars, their battle shattering " +
                     "the realm and unleashing the Void upon the world.\n\n" +
                     "Mortals were caught in the crossfire. Those who survived the cataclysm were changed, " +
                     "granted fragments of divine power. They became the first of the current age—heroes who must " +
                     "discover what happened and prevent the gods' return from bringing final destruction."
        };

        _loreEntries["world_intro"] = new LoreEntry
        {
            Id = "world_intro",
            Title = "The World of Aethermoor",
            Category = "Story",
            UnlockLevel = 1,
            Content = "Aethermoor is a shattered realm, fragments of the original world held together by ancient magic.\n\n" +
                     "13 Biomes, each ruled by an Elder God:\n" +
                     "1. Verdant Grove (Nature)\n" +
                     "2. Shadow Mountains (Shadow)\n" +
                     "3. Crypts of Mortality (Death)\n" +
                     "4. Scorched Lands (Fire)\n" +
                     "5. Frozen Wastes (Ice)\n" +
                     "6. Infernal Pits (Hellfire)\n" +
                     "7. Enchanted Forest (Magic)\n" +
                     "8. Shadow Realm (Darkness)\n" +
                     "9. Void Dimensions (Void)\n" +
                     "10. Stone Peaks (Earth)\n" +
                     "11. Sacred Groves (Holy)\n" +
                     "12. Sky Citadel (Air)\n" +
                     "13. Sunken Depths (Water)\n\n" +
                     "Between the biomes lie the Shattered Wastes—dangerous crossing zones where nothing thrives."
        };

        _loreEntries["elder_gods"] = new LoreEntry
        {
            Id = "elder_gods",
            Title = "The Elder Gods",
            Category = "Story",
            UnlockLevel = 1,
            Content = "The Elder Gods were once the caretakers of the realm. Now they are scattered, weakened, " +
                     "and trapped in their respective biomes.\n\n" +
                     "Each god embodies an element and grants power to those who follow their path.\n\n" +
                     "The player seeks to:\n" +
                     "- Discover what happened in the God Wars\n" +
                     "- Gather power to challenge the gods\n" +
                     "- Ultimately defeat or ally with the Elder Gods\n" +
                     "- Prevent the Void from consuming what remains"
        };

        _loreEntries["character_motivation"] = new LoreEntry
        {
            Id = "character_motivation",
            Title = "Your Story Begins",
            Category = "Story",
            UnlockLevel = 1,
            Content = "You are a survivor of the Shattered Lands, one of many who eke out a desperate existence " +
                     "in the border zones between biomes.\n\n" +
                     "Your journey begins in Verdant Grove, where you discover you are not as ordinary as you believed. " +
                     "Fragments of divine power lie dormant within you—power the Elder Gods would kill to possess.\n\n" +
                     "Your goals:\n" +
                     "1. Master your powers\n" +
                     "2. Uncover the truth of the God Wars\n" +
                     "3. Grow strong enough to challenge the Elder Gods\n" +
                     "4. Discover your true heritage\n" +
                     "5. Decide the fate of Aethermoor"
        };

        _loreEntries["zone_progression"] = new LoreEntry
        {
            Id = "zone_progression",
            Title = "Zone Progression",
            Category = "Story",
            UnlockLevel = 1,
            Content = "As you grow stronger, you will venture into increasingly dangerous zones:\n\n" +
                     "Early Game (1-20):\n" +
                     "- Verdant Grove (Tier 1)\n" +
                     "- Shadow Mountains (Tier 2)\n\n" +
                     "Mid Game (20-50):\n" +
                     "- Crypts of Mortality (Tier 3)\n" +
                     "- Scorched Lands (Tier 4)\n" +
                     "- Frozen Wastes (Tier 5)\n\n" +
                     "Late Game (50-75):\n" +
                     "- Infernal Pits (Tier 6)\n" +
                     "- Enchanted Forest (Tier 7)\n" +
                     "- Shadow Realm (Tier 8)\n\n" +
                     "End Game (75-100):\n" +
                     "- Void Dimensions (Tier 9)\n" +
                     "- Elder God Realms (Tier 10)\n\n" +
                     "Waypoints unlock fast travel between visited zones."
        };

        _loreEntries["pvp_intro"] = new LoreEntry
        {
            Id = "pvp_intro",
            Title = "The Art of PvP",
            Category = "PvP",
            UnlockLevel = 10,
            Content = "Player vs Player combat is available in designated zones and arenas.\n\n" +
                     "PvP Zones:\n" +
                     "- Arena of Champions: Match-based combat\n" +
                     "- Shadow Battleground: Team-based warfare\n" +
                     "- Guild Wars: Territory control\n\n" +
                     "PvP Mechanics:\n" +
                     "- Honor system tracks kills/deaths\n" +
                     "- Seasonal rankings with rewards\n" +
                     "- Special PvP-only skills\n\n" +
                     "Tips:\n" +
                     "- Watch for hostile players (red name)\n" +
                     "- Safe zones disallow PvP\n" +
                     "- Ranked matches require preparation"
        };
    }

    private void LoadFactions()
    {
        _factions["circle_of_magi"] = new FactionData
        {
            Id = "circle_of_magi",
            Name = "Circle of Magi",
            Description = "Ancient order of arcane practitioners.",
            Allegiance = "Neutral",
            BonusClasses = new() { "Wizard", "Warlock" },
            Perks = new() { "spell_damage_5", "mana_regen_10", "craft_discount_10" },
            ReputationRanks = new() { "Initiate", "Apprentice", "Journeyman", "Master", "Archmage", "Grand Magus" }
        };

        _factions["order_of_the_solar"] = new FactionData
        {
            Id = "order_of_the_solar",
            Name = "Order of the Solar",
            Description = "Holy knights fighting shadow.",
            Allegiance = "Light",
            BonusClasses = new() { "Paladin", "Templar" },
            Perks = new() { "holy_damage_5", "healing_10", "undead_damage_10" },
            ReputationRanks = new() { "Squire", "Knight", "Captain", "Commander", "Lord", "High Lord" }
        };

        _factions["druids_of_the_grove"] = new FactionData
        {
            Id = "druids_of_the_grove",
            Name = "Druids of the Grove",
            Description = "Guardians of nature.",
            Allegiance = "Nature",
            BonusClasses = new() { "Druid", "Ranger" },
            Perks = new() { "nature_damage_5", "pet_health_15", "beast_damage_5" },
            ReputationRanks = new() { "Sapling", "Druid", "Elder Druid", "Archdruid", "Keeper", "Voice of Nature" }
        };

        _factions["brotherhood_of_blood"] = new FactionData
        {
            Id = "brotherhood_of_blood",
            Name = "Brotherhood of Blood",
            Description = "Warriors who embrace battle.",
            Allegiance = "Chaos",
            BonusClasses = new() { "Berserker", "Barbarian" },
            Perks = new() { "physical_damage_5", "lifesteal_5", "rage_bonus_10" },
            ReputationRanks = new() { "Basher", "Slayer", "Warrior", "Champion", "Warlord", "Blood Lord" }
        };

        _factions["covenant_of_shadows"] = new FactionData
        {
            Id = "covenant_of_shadows",
            Name = "Covenant of Shadows",
            Description = "Secretive intelligence gatherers.",
            Allegiance = "Shadow",
            BonusClasses = new() { "Rogue", "Assassin" },
            Perks = new() { "critical_chance_3", "evasion_10", "stealth_bonus_15" },
            ReputationRanks = new() { "Drifter", "Shadow", "Keeper", "Master", "Patriarch", "Covenant Leader" }
        };

        _factions["crafters_guild"] = new FactionData
        {
            Id = "crafters_guild",
            Name = "Crafters Guild",
            Description = "Artisans who create magical items.",
            Allegiance = "Neutral",
            BonusClasses = new() { "All" },
            Perks = new() { "craft_success_10", "material_discount_15", "salvage_boost_20" },
            ReputationRanks = new() { "Apprentice", "Journeyman", "Artisan", "Master Crafter", "Grand Crafter", "Guild Master" }
        };

        _factions["merchants_union"] = new FactionData
        {
            Id = "merchants_union",
            Name = "Merchants Union",
            Description = "Traders who facilitate commerce.",
            Allegiance = "Neutral",
            BonusClasses = new() { "All" },
            Perks = new() { "trade_tax_discount_10", "vendor_prices_5", "auction_discount_5" },
            ReputationRanks = new() { "Peddler", "Trader", "Merchant", "Senior Merchant", "Master Merchant", "Trade Prince" }
        };
    }

    public LoreEntry? GetLoreEntry(string id)
    {
        return _loreEntries.TryGetValue(id, out var entry) ? entry : null;
    }

    public FactionData? GetFaction(string id)
    {
        return _factions.TryGetValue(id, out var faction) ? faction : null;
    }

    public List<FactionData> GetAllFactions()
    {
        return new List<FactionData>(_factions.Values);
    }

    public List<FactionData> GetFactionsForClass(string characterClass)
    {
        var result = new List<FactionData>();
        foreach (var faction in _factions.Values)
        {
            if (faction.BonusClasses.Contains("All") || faction.BonusClasses.Contains(characterClass))
            {
                result.Add(faction);
            }
        }
        return result;
    }

    public string GetFactionReputation(string factionId)
    {
        return _factionReputations.TryGetValue(factionId, out var rank) ? rank : "Neutral";
    }

    public int GetReputationRankIndex(string rankName)
    {
        foreach (var faction in _factions.Values)
        {
            var index = faction.ReputationRanks.IndexOf(rankName);
            if (index >= 0) return index;
        }
        return 0;
    }

    public List<LoreEntry> GetLoreByCategory(string category)
    {
        var result = new List<LoreEntry>();
        foreach (var entry in _loreEntries.Values)
        {
            if (entry.Category.Equals(category, StringComparison.OrdinalIgnoreCase))
            {
                result.Add(entry);
            }
        }
        return result;
    }

    public List<string> GetLoreCategories()
    {
        var result = new List<string>();
        foreach (var entry in _loreEntries.Values)
        {
            if (!result.Contains(entry.Category))
            {
                result.Add(entry.Category);
            }
        }
        return result;
    }

    public void UnlockLore(string loreId)
    {
        if (_loreEntries.TryGetValue(loreId, out var entry))
        {
            entry.IsUnlocked = true;
        }
    }

    public List<LoreEntry> GetUnlockedLore()
    {
        var result = new List<LoreEntry>();
        foreach (var entry in _loreEntries.Values)
        {
            if (entry.IsUnlocked)
            {
                result.Add(entry);
            }
        }
        return result;
    }
}