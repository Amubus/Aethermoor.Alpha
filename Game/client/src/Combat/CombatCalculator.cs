using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;

namespace FallenEmpire.Client.Combat
{
    public class CombatCalculator
    {
        private static CombatCalculator? _instance;
        public static CombatCalculator Instance => _instance ??= new CombatCalculator();

        private Random _random = new();

        private CombatCalculator() { }

        public CombatResult CalculateDamage(float baseDamage, float attackerCritChance, float attackerCritMult, 
            float defenderArmor, int defenderLevel, float defenderDodgeChance, float defenderBlockChance, string damageType)
        {
            var result = new CombatResult
            {
                RawDamage = baseDamage,
                DamageType = damageType,
                IsCritical = false,
                WasBlocked = false,
                WasDodged = false
            };

            var isCritical = _random.NextDouble() * 100 < attackerCritChance;
            if (isCritical)
            {
                result.IsCritical = true;
                result.Damage = baseDamage * attackerCritMult;
            }
            else
            {
                result.Damage = baseDamage;
            }

            var wasBlocked = _random.NextDouble() * 100 < defenderBlockChance;
            if (wasBlocked)
            {
                result.WasBlocked = true;
                result.Damage *= 0.3f;
            }

            var wasDodged = _random.NextDouble() * 100 < defenderDodgeChance;
            if (wasDodged)
            {
                result.WasDodged = true;
                result.Damage = 0;
                return result;
            }

            var mitigation = defenderArmor / (defenderArmor + 100 + defenderLevel * 5);
            result.Damage = result.Damage * (1 - Math.Clamp(mitigation, 0, 0.75f));
            result.FinalDamage = (int)result.Damage;
            
            return result;
        }

        public float CalculateDamageReduction(float armor, int level)
        {
            return armor / (armor + 100 + level * 5);
        }

        public bool IsCriticalHit(float critChance)
        {
            return _random.NextDouble() * 100 < critChance;
        }

        public bool DoesBlock(float blockChance)
        {
            return _random.NextDouble() * 100 < blockChance;
        }

        public bool DoesDodge(float dodgeChance)
        {
            return _random.NextDouble() * 100 < dodgeChance;
        }
    }

    public class CombatResult
    {
        public float RawDamage { get; set; }
        public float Damage { get; set; }
        public int FinalDamage { get; set; }
        public string DamageType { get; set; } = "";
        public bool IsCritical { get; set; }
        public bool WasBlocked { get; set; }
        public bool WasDodged { get; set; }
    }
}