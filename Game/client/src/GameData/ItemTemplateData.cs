using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace FallenEmpire.Client.GameData
{
    public class ItemTemplateData
    {
        [JsonPropertyName("items")]
        public List<ItemTemplate>? WeaponItems { get; set; }

        [JsonPropertyName("armor_items")]
        public List<ItemTemplate>? ArmorItems { get; set; }

        [JsonPropertyName("accessory_items")]
        public List<ItemTemplate>? AccessoryItems { get; set; }
    }

    public class ItemTemplate
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("type")]
        public string Type { get; set; } = "";

        [JsonPropertyName("slot")]
        public string Slot { get; set; } = "";

        [JsonPropertyName("weaponType")]
        public string? WeaponType { get; set; }

        [JsonPropertyName("weaponHand")]
        public string? WeaponHand { get; set; }

        [JsonPropertyName("damage")]
        public DamageRange? Damage { get; set; }

        [JsonPropertyName("attackSpeed")]
        public float AttackSpeed { get; set; }

        [JsonPropertyName("range")]
        public float Range { get; set; }

        [JsonPropertyName("spellDamage")]
        public int SpellDamage { get; set; }

        [JsonPropertyName("fireDamage")]
        public int FireDamage { get; set; }

        [JsonPropertyName("coldDamage")]
        public int ColdDamage { get; set; }

        [JsonPropertyName("lightningDamage")]
        public int LightningDamage { get; set; }

        [JsonPropertyName("poisonDamage")]
        public int PoisonDamage { get; set; }

        [JsonPropertyName("bleedDamage")]
        public int BleedDamage { get; set; }

        [JsonPropertyName("holyDamage")]
        public int HolyDamage { get; set; }

        [JsonPropertyName("chaosDamage")]
        public int ChaosDamage { get; set; }

        [JsonPropertyName("defense")]
        public int Defense { get; set; }

        [JsonPropertyName("block")]
        public int Block { get; set; }

        [JsonPropertyName("energyShield")]
        public int EnergyShield { get; set; }

        [JsonPropertyName("level")]
        public int Level { get; set; }

        [JsonPropertyName("quality")]
        public string Quality { get; set; } = "Normal";

        [JsonPropertyName("ilvl")]
        public int Ilvl { get; set; }

        [JsonPropertyName("requiredLevel")]
        public int RequiredLevel { get; set; }

        [JsonPropertyName("sockets")]
        public int Sockets { get; set; }

        [JsonPropertyName("description")]
        public string Description { get; set; } = "";

        [JsonPropertyName("cost")]
        public int Cost { get; set; }

        [JsonPropertyName("factionOrigin")]
        public string FactionOrigin { get; set; } = "";

        [JsonPropertyName("zoneOrigin")]
        public string ZoneOrigin { get; set; } = "";

        [JsonPropertyName("stats")]
        public Dictionary<string, object>? Stats { get; set; }

        [JsonPropertyName("implicit")]
        public ImplicitStat? Implicit { get; set; }

        [JsonPropertyName("availablePrefixes")]
        public List<string>? AvailablePrefixes { get; set; }

        [JsonPropertyName("availableSuffixes")]
        public List<string>? AvailableSuffixes { get; set; }
    }

    public class DamageRange
    {
        [JsonPropertyName("min")]
        public int Min { get; set; }

        [JsonPropertyName("max")]
        public int Max { get; set; }

        [JsonPropertyName("type")]
        public string Type { get; set; } = "Physical";
    }

    public class ImplicitStat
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

    public class ItemWithPrefixData
    {
        [JsonPropertyName("items_with_prefixes")]
        public List<ItemWithPrefix>? Items { get; set; }
    }

    public class ItemWithPrefix
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("base_item_id")]
        public string BaseItemId { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("type")]
        public string Type { get; set; } = "";

        [JsonPropertyName("slot")]
        public string Slot { get; set; } = "";

        [JsonPropertyName("weaponType")]
        public string? WeaponType { get; set; }

        [JsonPropertyName("weaponHand")]
        public string? WeaponHand { get; set; }

        [JsonPropertyName("damage")]
        public DamageRange? Damage { get; set; }

        [JsonPropertyName("attackSpeed")]
        public float AttackSpeed { get; set; }

        [JsonPropertyName("range")]
        public float Range { get; set; }

        [JsonPropertyName("spellDamage")]
        public int SpellDamage { get; set; }

        [JsonPropertyName("fireDamage")]
        public int FireDamage { get; set; }

        [JsonPropertyName("coldDamage")]
        public int ColdDamage { get; set; }

        [JsonPropertyName("lightningDamage")]
        public int LightningDamage { get; set; }

        [JsonPropertyName("defense")]
        public int Defense { get; set; }

        [JsonPropertyName("block")]
        public int Block { get; set; }

        [JsonPropertyName("energyShield")]
        public int EnergyShield { get; set; }

        [JsonPropertyName("level")]
        public int Level { get; set; }

        [JsonPropertyName("quality")]
        public string Quality { get; set; } = "Magic";

        [JsonPropertyName("ilvl")]
        public int Ilvl { get; set; }

        [JsonPropertyName("requiredLevel")]
        public int RequiredLevel { get; set; }

        [JsonPropertyName("sockets")]
        public int Sockets { get; set; }

        [JsonPropertyName("description")]
        public string Description { get; set; } = "";

        [JsonPropertyName("cost")]
        public int Cost { get; set; }

        [JsonPropertyName("factionOrigin")]
        public string FactionOrigin { get; set; } = "";

        [JsonPropertyName("zoneOrigin")]
        public string ZoneOrigin { get; set; } = "";

        [JsonPropertyName("prefix")]
        public PrefixInfo? Prefix { get; set; }

        [JsonPropertyName("prefix_mods")]
        public Dictionary<string, float>? PrefixMods { get; set; }

        [JsonPropertyName("suffix")]
        public SuffixInfo? Suffix { get; set; }

        [JsonPropertyName("suffix_mods")]
        public Dictionary<string, float>? SuffixMods { get; set; }

        [JsonPropertyName("stats")]
        public Dictionary<string, float>? Stats { get; set; }
    }

    public class PrefixInfo
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("tier")]
        public string Tier { get; set; } = "";
    }

    public class SuffixInfo
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("tier")]
        public string Tier { get; set; } = "";
    }
}