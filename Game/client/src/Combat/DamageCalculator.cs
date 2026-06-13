using System;
using System.Collections.Generic;

namespace FallenEmpire.Client.Combat;

public class DamageCalculator
{
    public static DamageResult CalculateDamage(AttackInfo attack, CombatEntity target)
    {
        float baseDamage = attack.BaseDamage;
        
        float increasedDamage = 0;
        foreach (var modifier in attack.IncreasedModifiers)
        {
            increasedDamage += modifier;
        }
        
        float totalDamage = baseDamage * (1 + increasedDamage / 100f);
        
        float flatBonus = 0;
        foreach (var modifier in attack.FlatModifiers)
        {
            flatBonus += modifier;
        }
        totalDamage += flatBonus;
        
        bool isCritical = CalculateCritical(attack.Attacker, out float critMultiplier);
        if (isCritical)
        {
            totalDamage *= critMultiplier / 100f;
        }
        
        float mitigation = CalculateMitigation(target, attack.DamageType);
        totalDamage *= (1 - mitigation);
        
        float absorption = CalculateAbsorption(target, attack.DamageType);
        totalDamage -= absorption;
        
        totalDamage = Math.Max(1, totalDamage);
        
        return new DamageResult
        {
            Damage = totalDamage,
            IsCritical = isCritical,
            DamageType = attack.DamageType,
            Blocked = mitigation * 100,
            Absorbed = absorption
        };
    }

    public static bool CalculateCritical(CombatEntity attacker, out float critMultiplier)
    {
        float critChance = 5f;
        
        if (attacker.Stats.Dexterity > 0)
        {
            critChance += attacker.Stats.Dexterity / 50f;
        }
        
        critChance += attacker.Stats.CritChance;
        
        critChance = Math.Clamp(critChance, 0, 100);
        
        bool isCrit = Random.Shared.NextDouble() * 100 < critChance;
        
        critMultiplier = 150f + attacker.Stats.CritMultiplier;
        
        return isCrit;
    }

    public static float CalculateMitigation(CombatEntity target, DamageType damageType)
    {
        float armorMitigation = 0;
        float resistanceMitigation = 0;
        
        if (damageType == DamageType.Physical)
        {
            float armor = target.Stats.Armor;
            int level = target.Level;
            armorMitigation = armor / (armor + 100 + (level * 5));
        }
        else
        {
            float resistance = GetResistance(target, damageType);
            resistanceMitigation = (resistance / 100f);
        }
        
        return Math.Clamp(armorMitigation + resistanceMitigation, 0, 0.75f);
    }

    public static float GetResistance(CombatEntity target, DamageType type)
    {
        return type switch
        {
            DamageType.Fire => target.Stats.FireResistance,
            DamageType.Cold => target.Stats.ColdResistance,
            DamageType.Lightning => target.Stats.LightningResistance,
            DamageType.Chaos => target.Stats.ChaosResistance,
            DamageType.Holy => target.Stats.HolyResistance,
            DamageType.Mind => target.Stats.MindResistance,
            _ => 0
        };
    }

    public static float CalculateAbsorption(CombatEntity target, DamageType damageType)
    {
        return 0;
    }

    public static float CalculateDPS(CombatEntity attacker, SkillData? skill = null)
    {
        float damage = attacker.Stats.PhysicalDamage;
        float speed = attacker.Stats.AttackSpeed;
        
        if (skill != null)
        {
            damage += skill.Damage;
            speed *= skill.SpeedMultiplier;
        }
        
        return damage * speed;
    }
}

public struct AttackInfo
{
    public CombatEntity Attacker { get; set; }
    public float BaseDamage { get; set; }
    public DamageType DamageType { get; set; }
    public List<float> IncreasedModifiers { get; set; }
    public List<float> FlatModifiers { get; set; }
    public bool CanCrit { get; set; }
    public bool CanDodge { get; set; }
    public bool CanBlock { get; set; }

    public AttackInfo()
    {
        Attacker = null!;
        BaseDamage = 0;
        DamageType = DamageType.Physical;
        IncreasedModifiers = new List<float>();
        FlatModifiers = new List<float>();
        CanCrit = true;
        CanDodge = true;
        CanBlock = true;
    }
}

public struct DamageResult
{
    public float Damage { get; set; }
    public bool IsCritical { get; set; }
    public DamageType DamageType { get; set; }
    public float Blocked { get; set; }
    public float Absorbed { get; set; }
    public bool WasDodged { get; set; }
    public bool WasBlocked { get; set; }
}

public class CombatEntity
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public int Level { get; set; } = 1;
    public CombatStats Stats { get; set; } = new();
    public float CurrentHP { get; set; }
    public float MaxHP { get; set; } = 100;
    public float CurrentMana { get; set; }
    public float MaxMana { get; set; } = 50;
    public List<StatusEffect> ActiveEffects { get; set; } = new();
    public bool IsAlive => CurrentHP > 0;
    public bool IsInvulnerable { get; set; }
}

public class CombatStats
{
    public float Strength { get; set; }
    public float Dexterity { get; set; }
    public float Intelligence { get; set; }
    public float Vitality { get; set; }
    public float Spirit { get; set; }
    
    public float MaxHP { get; set; } = 100;
    public float MaxMana { get; set; } = 50;
    public float HPPerSecond { get; set; } = 1;
    public float ManaPerSecond { get; set; } = 2;
    
    public float PhysicalDamage { get; set; }
    public float SpellDamage { get; set; }
    
    public float AttackSpeed { get; set; } = 1f;
    public float CastSpeed { get; set; } = 1f;
    
    public float CritChance { get; set; } = 5f;
    public float CritMultiplier { get; set; } = 150f;
    
    public float Armor { get; set; }
    public float FireResistance { get; set; } = -25f;
    public float ColdResistance { get; set; } = -25f;
    public float LightningResistance { get; set; } = -25f;
    public float ChaosResistance { get; set; } = -25f;
    public float HolyResistance { get; set; } = -25f;
    public float MindResistance { get; set; } = -25f;
    
    public float Dodge { get; set; }
    public float Block { get; set; }
    public float MoveSpeed { get; set; }
    public float PickupRadius { get; set; }
}

public enum StatusEffectType
{
    Buff,
    Debuff,
    DoT,
    HoT,
    Stun,
    Freeze,
    Fear,
    Root,
    Silence
}

public class StatusEffect
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public StatusEffectType Type { get; set; }
    public float Duration { get; set; }
    public float RemainingDuration { get; set; }
    public float TickRate { get; set; }
    public float RemainingTickTime { get; set; }
    public Dictionary<string, float> StatModifiers { get; set; } = new();
    public int SourceEntityId { get; set; }
    public bool IsBeneficial { get; set; }
    public Action<CombatEntity, float>? OnTick { get; set; }
}

public enum DamageType
{
    Physical = 0,
    Fire = 1,
    Cold = 2,
    Lightning = 3,
    Chaos = 4,
    Holy = 5,
    Mind = 6
}