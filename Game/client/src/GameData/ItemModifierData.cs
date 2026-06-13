using System.Collections.Generic;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FallenEmpire.Client.GameData
{
    public class ItemModifierData
    {
        [JsonPropertyName("item_modification")]
        public ItemModification? ItemModification { get; set; }

        [JsonPropertyName("prefixes")]
        public List<ItemPrefix>? Prefixes { get; set; }

        [JsonPropertyName("suffixes")]
        public List<ItemSuffix>? Suffixes { get; set; }

        [JsonPropertyName("implicit_mods")]
        public Dictionary<string, List<ImplicitMod>>? ImplicitMods { get; set; }
    }

    public class ItemModification
    {
        [JsonPropertyName("item_level_table")]
        public ItemLevelTable? ItemLevelTable { get; set; }

        [JsonPropertyName("quality_spawn_rates")]
        public Dictionary<string, QualitySpawnRate>? QualitySpawnRates { get; set; }
    }

    public class ItemLevelTable
    {
        [JsonPropertyName("levels")]
        public List<ItemLevelInfo>? Levels { get; set; }
    }

    public class ItemLevelInfo
    {
        [JsonPropertyName("ilvl")]
        public int ItemLevel { get; set; }

        [JsonPropertyName("required_level")]
        public int RequiredLevel { get; set; }

        [JsonPropertyName("max_affixes")]
        public int MaxAffixes { get; set; }

        [JsonPropertyName("tier_availability")]
        public List<string>? TierAvailability { get; set; }
    }

    public class QualitySpawnRate
    {
        [JsonPropertyName("prefix_chance")]
        public int PrefixChance { get; set; }

        [JsonPropertyName("suffix_chance")]
        public int SuffixChance { get; set; }

        [JsonPropertyName("fractured_chance")]
        public int FracturedChance { get; set; }

        [JsonPropertyName("always_max_tier")]
        public bool AlwaysMaxTier { get; set; }
    }

    public class ItemPrefix
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("tier")]
        public string Tier { get; set; } = "";

        [JsonPropertyName("ilvl_required")]
        public int IlvlRequired { get; set; }

        [JsonPropertyName("item_types")]
        public List<string>? ItemTypes { get; set; }

        [JsonPropertyName("stat_requirements")]
        public Dictionary<string, int>? StatRequirements { get; set; }

        [JsonPropertyName("spawn_weight")]
        public int SpawnWeight { get; set; }

        [JsonPropertyName("mods")]
        public List<ModifierStat>? Mods { get; set; }
    }

    public class ItemSuffix
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("tier")]
        public string Tier { get; set; } = "";

        [JsonPropertyName("ilvl_required")]
        public int IlvlRequired { get; set; }

        [JsonPropertyName("item_types")]
        public List<string>? ItemTypes { get; set; }

        [JsonPropertyName("stat_requirements")]
        public Dictionary<string, int>? StatRequirements { get; set; }

        [JsonPropertyName("spawn_weight")]
        public int SpawnWeight { get; set; }

        [JsonPropertyName("mods")]
        public List<ModifierStat>? Mods { get; set; }
    }

    public class ModifierStat
    {
        [JsonPropertyName("stat")]
        public string Stat { get; set; } = "";

        [JsonPropertyName("min")]
        public float Min { get; set; }

        [JsonPropertyName("max")]
        public float Max { get; set; }

        [JsonPropertyName("type")]
        public string Type { get; set; } = "add";
    }

    public class ImplicitMod
    {
        [JsonPropertyName("mod")]
        public ImplicitModInfo? Mod { get; set; }
    }

    public class ImplicitModInfo
    {
        [JsonPropertyName("stat")]
        public string Stat { get; set; } = "";

        [JsonPropertyName("value")]
        public float Value { get; set; }

        [JsonPropertyName("per_str")]
        public float PerStr { get; set; }

        [JsonPropertyName("per_dex")]
        public float PerDex { get; set; }

        [JsonPropertyName("per_int")]
        public float PerInt { get; set; }

        [JsonPropertyName("per_vit")]
        public float PerVit { get; set; }
    }
}