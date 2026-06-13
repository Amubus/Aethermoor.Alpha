using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;

namespace FallenEmpire.Client.Entities
{
    public class Item
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public ItemType Type { get; set; }
        public ItemQuality Quality { get; set; }
        public int Level { get; set; } = 1;
        public int ItemLevel { get; set; } = 1;
        public int RequiredLevel { get; set; } = 1;
        public int Quantity { get; set; } = 1;
        public int MaxStack { get; set; } = 1;
        public int Price { get; set; }
        public Texture2D? Texture { get; set; }
        
        public DamageData? Damage { get; set; }
        public int Defense { get; set; }
        public int Block { get; set; }
        public float AttackSpeed { get; set; }
        public float Range { get; set; }
        public int SpellDamage { get; set; }
        
        public Dictionary<string, float> Stats { get; set; } = new();
        public List<Socket> Sockets { get; set; } = new();
        
        public ItemPrefix? Prefix { get; set; }
        public ItemSuffix? Suffix { get; set; }
        public List<ItemPrefix> AdditionalPrefixes { get; set; } = new();
        public List<ItemSuffix> AdditionalSuffixes { get; set; } = new();
        
        public float ImplicitStat { get; set; }
        public float QualityBonus { get; set; }
        
        public bool IsCorrupted { get; set; }
        public bool IsElder { get; set; }
        public bool IsShaper { get; set; }
        public bool IsFractured { get; set; }
        
        public string? FactionInfluence { get; set; }
        public Dictionary<string, float> FactionBonuses { get; set; } = new();
        
        public bool IsStackable => MaxStack > 1;
        public bool IsEquippable => Type == ItemType.Weapon || Type == ItemType.Armor || Type == ItemType.Ring || Type == ItemType.Amulet;
        
        public int TotalAffixCount => (Prefix != null ? 1 : 0) + AdditionalPrefixes.Count + (Suffix != null ? 1 : 0) + AdditionalSuffixes.Count;
        
        public float GetStat(string statName)
        {
            return Stats.TryGetValue(statName, out var value) ? value : 0;
        }
        
        public Dictionary<string, float> GetAllStats()
        {
            var allStats = new Dictionary<string, float>(Stats);
            
            if (Prefix != null && Prefix.Mods != null)
            {
                foreach (var mod in Prefix.Mods)
                    allStats[mod.Stat] = allStats.GetValueOrDefault(mod.Stat, 0) + GetModValue(mod);
            }
            
            if (Suffix != null && Suffix.Mods != null)
            {
                foreach (var mod in Suffix.Mods)
                    allStats[mod.Stat] = allStats.GetValueOrDefault(mod.Stat, 0) + GetModValue(mod);
            }
            
            foreach (var prefix in AdditionalPrefixes)
            {
                if (prefix.Mods != null)
                    foreach (var mod in prefix.Mods)
                        allStats[mod.Stat] = allStats.GetValueOrDefault(mod.Stat, 0) + GetModValue(mod);
            }
            
            foreach (var suffix in AdditionalSuffixes)
            {
                if (suffix.Mods != null)
                    foreach (var mod in suffix.Mods)
                        allStats[mod.Stat] = allStats.GetValueOrDefault(mod.Stat, 0) + GetModValue(mod);
            }
            
            if (FactionInfluence != null && FactionBonuses.Count > 0)
            {
                foreach (var kvp in FactionBonuses)
                    allStats[kvp.Key] = allStats.GetValueOrDefault(kvp.Key, 0) + kvp.Value;
            }
            
            return allStats;
        }
        
        private float GetModValue(GameData.ModifierStat mod)
        {
            if (mod.Type == "percent")
                return mod.Min + (mod.Max - mod.Min) * 0.5f;
            return mod.Min + (mod.Max - mod.Min) * 0.5f;
        }
    }
    
    public class Socket
    {
        public SocketType Type { get; set; }
        public Item? Gem { get; set; }
        public bool IsFilled => Gem != null;
        public bool Linked { get; set; }
    }
    
    public enum ItemType
    {
        Weapon,
        Armor,
        Ring,
        Amulet,
        Belt,
        Boots,
        Gloves,
        Helmet,
        Shield,
        Potion,
        Scroll,
        Gem,
        CraftingMaterial,
        QuestItem,
        OneHandSword,
        TwoHandSword,
        OneHandAxe,
        TwoHandAxe,
        OneHandMace,
        TwoHandMace,
        Dagger,
        Scepter,
        Staff,
        Wand,
        Shortbow,
        Longbow,
        Crossbow,
        Claw
    }
    
    public enum ItemQuality
    {
        Common,
        Uncommon,
        Rare,
        Epic,
        Legendary,
        Mythic
    }
    
    public enum SocketType
    {
        Red,
        Green,
        Blue,
        Prismatic
    }
    
    public class Weapon : Item
    {
        public WeaponType WeaponType { get; set; }
        public WeaponHand Hand { get; set; }
        public List<WeaponBuff> AvailableBuffs { get; set; } = new();
        public List<WeaponBuff> ActiveBuffs { get; set; } = new();
        
        public float PhysicalDamageMin { get; set; }
        public float PhysicalDamageMax { get; set; }
        public float ElementalDamage { get; set; }
        public float ChaosDamage { get; set; }
        public float CriticalChance { get; set; }
        public float AttackSpeedBonus { get; set; }
    }
    
    public enum WeaponType
    {
        Sword,
        Axe,
        Mace,
        Dagger,
        Spear,
        Bow,
        Crossbow,
        Staff,
        Wand,
        Polearm,
        Claw,
        Scepter
    }
    
    public enum WeaponHand
    {
        OneHand,
        TwoHand,
        MainHand,
        OffHand
    }
    
    public class WeaponBuff
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public int Level { get; set; }
        public Dictionary<string, float> Stats { get; set; } = new();
    }
    
    public class ItemPrefix
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public int Tier { get; set; }
        public List<GameData.ModifierStat>? Mods { get; set; }
    }
    
    public class ItemSuffix
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public int Tier { get; set; }
        public List<GameData.ModifierStat>? Mods { get; set; }
    }

    public class DamageData
    {
        public int Min { get; set; }
        public int Max { get; set; }
        public string Type { get; set; } = "Physical";
    }
}