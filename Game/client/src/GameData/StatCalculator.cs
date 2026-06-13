using System.Linq;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class StatCalculator
    {
        private static StatCalculator? _instance;
        public static StatCalculator Instance => _instance ??= new StatCalculator();

        private StatCalculator() { }

        public void CalculateStats(PlayerData player)
        {
            var baseStats = GetBaseStats(player);
            var equipmentStats = GetEquipmentStats(player.Equipment);
            var levelStats = GetLevelStats(player.Level);

            player.Stats.Strength = baseStats.Strength + equipmentStats.Strength + levelStats.Strength;
            player.Stats.Dexterity = baseStats.Dexterity + equipmentStats.Dexterity + levelStats.Dexterity;
            player.Stats.Intelligence = baseStats.Intelligence + equipmentStats.Intelligence + levelStats.Intelligence;
            player.Stats.Vitality = baseStats.Vitality + equipmentStats.Vitality + levelStats.Vitality;
            player.Stats.Wisdom = baseStats.Wisdom + equipmentStats.Wisdom + levelStats.Wisdom;

            player.Stats.MaxHealth = 100 + (player.Level - 1) * 20 + player.Stats.Vitality * 5 + equipmentStats.MaxHealth;
            player.Stats.MaxMana = 50 + (player.Level - 1) * 10 + player.Stats.Wisdom * 3 + equipmentStats.MaxMana;

            player.Stats.AttackSpeed = 1.0f + player.Stats.Dexterity * 0.01f + equipmentStats.AttackSpeed;
            player.Stats.CastSpeed = 1.0f + player.Stats.Intelligence * 0.01f + equipmentStats.CastSpeed;

            player.Stats.CriticalChance = 5f + player.Stats.Dexterity * 0.1f + equipmentStats.CriticalChance;
            player.Stats.CriticalDamage = 1.5f + player.Stats.Dexterity * 0.01f + equipmentStats.CriticalDamage;

            player.Stats.BlockChance = player.Stats.Strength * 0.1f + equipmentStats.BlockChance;
            player.Stats.DodgeChance = player.Stats.Dexterity * 0.2f + equipmentStats.DodgeChance;

            player.Stats.Armor = equipmentStats.Armor;
            player.Stats.FireResistance = equipmentStats.FireResistance;
            player.Stats.ColdResistance = equipmentStats.ColdResistance;
            player.Stats.LightningResistance = equipmentStats.LightningResistance;
            player.Stats.ChaosResistance = equipmentStats.ChaosResistance;

            if (player.Health > player.Stats.MaxHealth) player.Health = player.Stats.MaxHealth;
            if (player.Mana > player.Stats.MaxMana) player.Mana = player.Stats.MaxMana;
        }

        private PlayerStats GetBaseStats(PlayerData player)
        {
            var stats = new PlayerStats();
            return stats;
        }

        private PlayerStats GetEquipmentStats(PlayerEquipment equipment)
        {
            var stats = new PlayerStats();

            foreach (var item in equipment.GetAllItems())
            {
                if (item == null) continue;

                if (item.Stats != null)
                {
                    foreach (var stat in item.Stats)
                    {
                        ApplyStat(stats, stat.Key, stat.Value);
                    }
                }

                if (item.Prefix?.Mods != null)
                {
                    foreach (var mod in item.Prefix.Mods)
                        ApplyStat(stats, mod.Stat, (mod.Min + mod.Max) / 2);
                }

                if (item.Suffix?.Mods != null)
                {
                    foreach (var mod in item.Suffix.Mods)
                        ApplyStat(stats, mod.Stat, (mod.Min + mod.Max) / 2);
                }
            }

            return stats;
        }

        private void ApplyStat(PlayerStats stats, string statName, float value)
        {
            switch (statName.ToLower())
            {
                case "strength": stats.Strength += (int)value; break;
                case "dexterity": stats.Dexterity += (int)value; break;
                case "intelligence": stats.Intelligence += (int)value; break;
                case "vitality": stats.Vitality += (int)value; break;
                case "wisdom": stats.Wisdom += (int)value; break;
                case "maxhealth": stats.MaxHealth += value; break;
                case "maxmana": stats.MaxMana += value; break;
                case "attackspeed": stats.AttackSpeed += value; break;
                case "castspeed": stats.CastSpeed += value; break;
                case "critchance": stats.CriticalChance += value; break;
                case "critdamage": stats.CriticalDamage += value; break;
                case "block": stats.BlockChance += value; break;
                case "dodge": stats.DodgeChance += value; break;
                case "armor": stats.Armor += value; break;
                case "fireresist": stats.FireResistance += value; break;
                case "coldresist": stats.ColdResistance += value; break;
                case "lightningresist": stats.LightningResistance += value; break;
                case "chaosresist": stats.ChaosResistance += value; break;
            }
        }

        private PlayerStats GetLevelStats(int level)
        {
            var stats = new PlayerStats();
            stats.Strength = (level - 1) * 2;
            stats.Dexterity = (level - 1) * 2;
            stats.Intelligence = (level - 1) * 2;
            stats.Vitality = (level - 1) * 2;
            stats.Wisdom = (level - 1) * 2;
            return stats;
        }

        public float CalculateDamage(PlayerData player, float baseDamage)
        {
            var damage = baseDamage * (1 + player.Stats.Strength * 0.05f);
            damage *= player.Stats.AttackSpeed;
            return damage;
        }

        public float CalculateSpellDamage(PlayerData player, float baseSpellDamage)
        {
            var damage = baseSpellDamage * (1 + player.Stats.Intelligence * 0.05f);
            damage *= player.Stats.CastSpeed;
            return damage;
        }

        public float CalculateDamageReduction(float damage, float armor, int level)
        {
            var mitigation = armor / (armor + 100 + level * 5);
            return damage * (1 - System.Math.Clamp(mitigation, 0, 0.75f));
        }

        public bool IsCriticalHit(PlayerData player)
        {
            return new Random().NextDouble() * 100 < player.Stats.CriticalChance;
        }

        public bool DoesBlock(PlayerData player)
        {
            return new Random().NextDouble() * 100 < player.Stats.BlockChance;
        }

        public bool DoesDodge(PlayerData player)
        {
            return new Random().NextDouble() * 100 < player.Stats.DodgeChance;
        }
    }
}