using System;
using System.Collections.Generic;

namespace FallenEmpire.Client.GameData;

public class SkillTreeDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string ClassId { get; set; } = "";
    public string SubClassId { get; set; } = "";
    public int Tier { get; set; } = 1;
    public SkillType Type { get; set; } = SkillType.Active;
    public SkillCategory Category { get; set; } = SkillCategory.Primary;
    public int MaxRank { get; set; } = 5;
    public int RequiredLevel { get; set; } = 1;
    public string RequiredSkill { get; set; } = "";
    public SkillEffect Effect { get; set; } = new();
    public List<SkillBonus> Bonuses { get; set; } = new();
    public int ManaCost { get; set; } = 0;
    public int Cooldown { get; set; } = 0;
    public float Range { get; set; } = 10;
    public float Radius { get; set; } = 0;
    public string Icon { get; set; } = "";
}

public enum SkillType { Active, Passive, Toggle, Aura }

public enum SkillCategory { Primary, Secondary, Utility, Mastery, GrandMastery, SubClass }

public class SkillEffect
{
    public string DamageType { get; set; } = "Physical";
    public float Damage { get; set; } = 0;
    public float DamagePercent { get; set; } = 0;
    public float HealPercent { get; set; } = 0;
    public float ShieldPercent { get; set; } = 0;
    public string StatusEffect { get; set; } = "";
    public int StatusDuration { get; set; } = 0;
    public int StatusChance { get; set; } = 100;
}

public class SkillBonus
{
    public string Stat { get; set; } = "";
    public int Value { get; set; } = 0;
    public int PerRank { get; set; } = 0;
}

public class LearnedSkill
{
    public string SkillId { get; set; } = "";
    public int Rank { get; set; } = 1;
    public DateTime LearnedAt { get; set; } = DateTime.Now;
}

public class SkillTreeManager
{
    private static SkillTreeManager? _instance;
    public static SkillTreeManager Instance => _instance ??= new SkillTreeManager();

        private Dictionary<string, SkillTreeDefinition> _skills = new();
    private Dictionary<string, List<string>> _skillTrees = new();
    private bool _initialized;

    private SkillTreeManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        LoadSkills();
    }

    private void LoadSkills()
    {
        LoadBarbarianSkills();
        LoadPaladinSkills();
        LoadNecromancerSkills();
        LoadWizardSkills();
        LoadRogueSkills();
        LoadRangerSkills();
        LoadMonkSkills();
        LoadBardSkills();
        LoadDruidSkills();
        LoadShamanSkills();
        LoadBerserkerSkills();
        LoadTemplarSkills();
        LoadWarlockSkills();
        LoadGuardianSkills();
    }

    private void LoadBarbarianSkills()
    {
        var barbarianTree = new List<string> { "bash", "cleave", "whirlwind", "berserker_rage", "ground_smash", "execute", "battlecry", "berserker" };
        
        _skillTrees["barbarian"] = barbarianTree;
        _skills["bash"] = new SkillTreeDefinition
        {
            Id = "bash", Name = "Bash", Description = "Heavy blow dealing damage.", ClassId = "barbarian", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 5, Cooldown = 3, Range = 5,
            Effect = new() { Damage = 15, DamageType = "Physical" }
        };
        _skills["cleave"] = new SkillTreeDefinition
        {
            Id = "cleave", Name = "Cleave", Description = "Strike multiple enemies.", ClassId = "barbarian", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "bash", ManaCost = 10, Cooldown = 5,
            Radius = 10, Effect = new() { Damage = 25, DamageType = "Physical" }
        };
        _skills["whirlwind"] = new SkillTreeDefinition
        {
            Id = "whirlwind", Name = "Whirlwind", Description = "Spin attack hitting all around.", ClassId = "barbarian", Tier = 3,
            Category = SkillCategory.Primary, RequiredSkill = "cleave", ManaCost = 15, Cooldown = 8,
            Radius = 15, Effect = new() { Damage = 40, DamageType = "Physical" }
        };
        _skills["berserker_rage"] = new SkillTreeDefinition
        {
            Id = "berserker_rage", Name = "Berserker Rage", Description = "Enter a rage increasing damage.", ClassId = "barbarian", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 20, Cooldown = 30, Type = SkillType.Toggle,
            Effect = new() { DamagePercent = 50 }
        };
        _skills["ground_smash"] = new SkillTreeDefinition
        {
            Id = "ground_smash", Name = "Ground Smash", Description = "Stun enemies with ground impact.", ClassId = "barbarian", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "berserker_rage", ManaCost = 15, Cooldown = 10,
            Radius = 20, Effect = new() { Damage = 30, DamageType = "Physical", StatusEffect = "Stun", StatusDuration = 2 }
        };
        _skills["execute"] = new SkillTreeDefinition
        {
            Id = "execute", Name = "Execute", Description = "Deadly blow on low health enemies.", ClassId = "barbarian", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "ground_smash", ManaCost = 25, Cooldown = 15,
            Effect = new() { DamagePercent = 200, DamageType = "Physical" }
        };
        _skills["battlecry"] = new SkillTreeDefinition
        {
            Id = "battlecry", Name = "Battle Cry", Description = "Shout to increase party damage.", ClassId = "barbarian", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 10, Cooldown = 45,
            Effect = new() { StatusEffect = "BattleCry", StatusDuration = 30 }
        };
        _skills["berserker"] = new SkillTreeDefinition
        {
            Id = "berserker", Name = "True Berserker", Description = "Ultimate rage skill.", ClassId = "barbarian", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "critical_chance", Value = 5 }, new() { Stat = "damage", Value = 20 } }
        };
    }

    private void LoadPaladinSkills()
    {
        _skillTrees["paladin"] = new() { "smite", "holy_strike", "divine_shield", "lay_on_hands", "consecration", "holy_wrath", "aura", "templar" };
        
        _skills["smite"] = new SkillTreeDefinition
        {
            Id = "smite", Name = "Smite", Description = "Holy strike dealing damage.", ClassId = "paladin", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 5, Range = 10,
            Effect = new() { Damage = 12, DamageType = "Holy" }
        };
        _skills["holy_strike"] = new SkillTreeDefinition
        {
            Id = "holy_strike", Name = "Holy Strike", Description = "Powerful holy blow.", ClassId = "paladin", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "smite", ManaCost = 12, Cooldown = 6,
            Effect = new() { Damage = 20, DamageType = "Holy", StatusEffect = "Holy", StatusChance = 50 }
        };
        _skills["divine_shield"] = new SkillTreeDefinition
        {
            Id = "divine_shield", Name = "Divine Shield", Description = "Protect with holy shield.", ClassId = "paladin", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 25, Cooldown = 60,
            Effect = new() { ShieldPercent = 50, StatusDuration = 10 }
        };
        _skills["lay_on_hands"] = new SkillTreeDefinition
        {
            Id = "lay_on_hands", Name = "Lay on Hands", Description = "Heal an ally.", ClassId = "paladin", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "divine_shield", ManaCost = 30, Cooldown = 120, Range = 10,
            Effect = new() { HealPercent = 40 }
        };
        _skills["consecration"] = new SkillTreeDefinition
        {
            Id = "consecration", Name = "Consecration", Description = "Holy ground damaging enemies.", ClassId = "paladin", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "lay_on_hands", ManaCost = 40, Cooldown = 30,
            Radius = 15, Effect = new() { Damage = 15, DamageType = "Holy", StatusDuration = 5 }
        };
        _skills["holy_wrath"] = new SkillTreeDefinition
        {
            Id = "holy_wrath", Name = "Holy Wrath", Description = "Divine judgement.", ClassId = "paladin", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 15, Cooldown = 20,
            Effect = new() { Damage = 25, DamageType = "Holy" }
        };
        _skills["aura"] = new SkillTreeDefinition
        {
            Id = "aura", Name = "Aura", Description = "Area buff aura.", ClassId = "paladin", Tier = 2,
            Category = SkillCategory.Utility, Type = SkillType.Aura,
            Effect = new() { StatusEffect = "Aura", StatusDuration = 30 }
        };
        _skills["templar"] = new SkillTreeDefinition
        {
            Id = "templar", Name = "Divine Templar", Description = "Become a holy protector.", ClassId = "paladin", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "health", Value = 30 }, new() { Stat = "healing", Value = 20 } }
        };
    }

    private void LoadNecromancerSkills()
    {
        _skillTrees["necromancer"] = new() { "bone_armor", "soul_drain", "raise_dead", "corpse_explosion", "death_coil", "lich_form", "bone_wall", "deathknight" };
        
        _skills["bone_armor"] = new SkillTreeDefinition
        {
            Id = "bone_armor", Name = "Bone Armor", Description = "Protect with bone shield.", ClassId = "necromancer", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 15, Cooldown = 30,
            Effect = new() { ShieldPercent = 25 }
        };
        _skills["soul_drain"] = new SkillTreeDefinition
        {
            Id = "soul_drain", Name = "Soul Drain", Description = "Drain souls to restore mana.", ClassId = "necromancer", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "bone_armor", ManaCost = 10, Cooldown = 10, Range = 15,
            Effect = new() { Damage = 8, DamageType = "Dark", HealPercent = 20 }
        };
        _skills["raise_dead"] = new SkillTreeDefinition
        {
            Id = "raise_dead", Name = "Raise Dead", Description = "Summon a skeleton minion.", ClassId = "necromancer", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 30, Cooldown = 60, Type = SkillType.Passive,
            Effect = new() { StatusEffect = "Summon" }
        };
        _skills["corpse_explosion"] = new SkillTreeDefinition
        {
            Id = "corpse_explosion", Name = "Corpse Explosion", Description = "Explode corpses for damage.", ClassId = "necromancer", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "raise_dead", ManaCost = 20, Cooldown = 15, Radius = 10,
            Effect = new() { Damage = 35, DamageType = "Dark" }
        };
        _skills["death_coil"] = new SkillTreeDefinition
        {
            Id = "death_coil", Name = "Death Coil", Description = "Lethal dark bolt.", ClassId = "necromancer", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "corpse_explosion", ManaCost = 25, Cooldown = 8, Range = 20,
            Effect = new() { Damage = 45, DamageType = "Dark" }
        };
        _skills["lich_form"] = new SkillTreeDefinition
        {
            Id = "lich_form", Name = "Lich Form", Description = "Become undead.", ClassId = "necromancer", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 50, Cooldown = 180,
            Effect = new() { StatusEffect = "Undead", StatusDuration = 30, ShieldPercent = 30 }
        };
        _skills["bone_wall"] = new SkillTreeDefinition
        {
            Id = "bone_wall", Name = "Bone Wall", Description = "Summon bone wall.", ClassId = "necromancer", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 35, Cooldown = 45,
            Effect = new() { StatusEffect = "Barrier", StatusDuration = 15 }
        };
        _skills["deathknight"] = new SkillTreeDefinition
        {
            Id = "deathknight", Name = "Death Knight", Description = "Undead warrior form.", ClassId = "necromancer", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "minion_damage", Value = 25 }, new() { Stat = "health", Value = 20 } }
        };
    }

    private void LoadWizardSkills()
    {
        _skillTrees["wizard"] = new() { "fireball", "ice_bolt", "lightning", "meteor", "frost_nova", "arcane_surge", "teleport", "pyromancer" };
        
        _skills["fireball"] = new SkillTreeDefinition
        {
            Id = "fireball", Name = "Fireball", Description = "Explosive fire bolt.", ClassId = "wizard", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 10, Cooldown = 6, Range = 20,
            Effect = new() { Damage = 20, DamageType = "Fire", StatusEffect = "Burning", StatusDuration = 3 }
        };
        _skills["ice_bolt"] = new SkillTreeDefinition
        {
            Id = "ice_bolt", Name = "Ice Bolt", Description = "Chilling ice projectile.", ClassId = "wizard", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "fireball", ManaCost = 12, Cooldown = 5, Range = 18,
            Effect = new() { Damage = 15, DamageType = "Cold", StatusEffect = "Frozen", StatusDuration = 2 }
        };
        _skills["lightning"] = new SkillTreeDefinition
        {
            Id = "lightning", Name = "Lightning", Description = "Chain lightning.", ClassId = "wizard", Tier = 2,
            Category = SkillCategory.Primary, ManaCost = 20, Cooldown = 10, Range = 15,
            Effect = new() { Damage = 30, DamageType = "Lightning" }
        };
        _skills["meteor"] = new SkillTreeDefinition
        {
            Id = "meteor", Name = "Meteor", Description = "Devastating meteor strike.", ClassId = "wizard", Tier = 3,
            Category = SkillCategory.Primary, RequiredSkill = "lightning", ManaCost = 50, Cooldown = 30,
            Radius = 20, Effect = new() { Damage = 80, DamageType = "Fire", StatusEffect = "Burning", StatusDuration = 5 }
        };
        _skills["frost_nova"] = new SkillTreeDefinition
        {
            Id = "frost_nova", Name = "Frost Nova", Description = "Freezing area blast.", ClassId = "wizard", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 25, Cooldown = 20, Radius = 15,
            Effect = new() { Damage = 15, DamageType = "Cold", StatusEffect = "Frozen", StatusDuration = 3 }
        };
        _skills["arcane_surge"] = new SkillTreeDefinition
        {
            Id = "arcane_surge", Name = "Arcane Surge", Description = "Powerful arcane blast.", ClassId = "wizard", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "frost_nova", ManaCost = 40, Cooldown = 45,
            Effect = new() { Damage = 60, DamageType = "Arcane" }
        };
        _skills["teleport"] = new SkillTreeDefinition
        {
            Id = "teleport", Name = "Teleport", Description = "Teleport to location.", ClassId = "wizard", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 15, Cooldown = 20,
            Effect = new() { StatusEffect = "Teleport" }
        };
        _skills["pyromancer"] = new SkillTreeDefinition
        {
            Id = "pyromancer", Name = "Inferno Master", Description = "Fire mastery.", ClassId = "wizard", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "fire_damage", Value = 30 }, new() { Stat = "critical_chance", Value = 5 } }
        };
    }

    private void LoadRogueSkills()
    {
        _skillTrees["rogue"] = new() { "backstab", "poison", "stealth", "ambush", "evasion", "combo_strike", "vanish", "assassin" };
        
        _skills["backstab"] = new SkillTreeDefinition
        {
            Id = "backstab", Name = "Backstab", Description = "Attack from behind.", ClassId = "rogue", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 4,
            Effect = new() { Damage = 18, DamageType = "Physical" }
        };
        _skills["poison"] = new SkillTreeDefinition
        {
            Id = "poison", Name = "Poison Blade", Description = "Coat blade in poison.", ClassId = "rogue", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "backstab", ManaCost = 12, Cooldown = 10,
            Effect = new() { Damage = 10, DamageType = "Poison", StatusEffect = "Poisoned", StatusDuration = 5 }
        };
        _skills["stealth"] = new SkillTreeDefinition
        {
            Id = "stealth", Name = "Stealth", Description = "Become invisible.", ClassId = "rogue", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 20, Cooldown = 30, Type = SkillType.Toggle,
            Effect = new() { StatusEffect = "Stealth" }
        };
        _skills["ambush"] = new SkillTreeDefinition
        {
            Id = "ambush", Name = "Ambush", Description = "Critical from stealth.", ClassId = "rogue", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "stealth", ManaCost = 15, Cooldown = 15,
            Effect = new() { Damage = 35, DamageType = "Physical", StatusChance = 50 }
        };
        _skills["evasion"] = new SkillTreeDefinition
        {
            Id = "evasion", Name = "Evasion", Description = "Dodge attacks.", ClassId = "rogue", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 45,
            Effect = new() { StatusEffect = "Evasion", StatusDuration = 10 }
        };
        _skills["combo_strike"] = new SkillTreeDefinition
        {
            Id = "combo_strike", Name = "Combo Strike", Description = "Rapid attacks.", ClassId = "rogue", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "ambush", ManaCost = 25, Cooldown = 20,
            Effect = new() { Damage = 45, DamageType = "Physical" }
        };
        _skills["vanish"] = new SkillTreeDefinition
        {
            Id = "vanish", Name = "Vanish", Description = "Teleport to stealth.", ClassId = "rogue", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 30, Cooldown = 60,
            Effect = new() { StatusEffect = "Stealth" }
        };
        _skills["assassin"] = new SkillTreeDefinition
        {
            Id = "assassin", Name = "Assassin", Description = "Deadly assassin form.", ClassId = "rogue", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "critical_chance", Value = 10 }, new() { Stat = "critical_damage", Value = 25 } }
        };
    }

    private void LoadRangerSkills()
    {
        _skillTrees["ranger"] = new() { "aimed_shot", "multishot", "trap", "pet_summon", "mortar", "barrage", "tracking", "pathfinder" };
        
        _skills["aimed_shot"] = new SkillTreeDefinition
        {
            Id = "aimed_shot", Name = "Aimed Shot", Description = "Precision shot.", ClassId = "ranger", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 10, Cooldown = 5, Range = 25,
            Effect = new() { Damage = 20, DamageType = "Physical" }
        };
        _skills["multishot"] = new SkillTreeDefinition
        {
            Id = "multishot", Name = "Multi-Shot", Description = "Shoot multiple arrows.", ClassId = "ranger", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "aimed_shot", ManaCost = 18, Cooldown = 12,
            Effect = new() { Damage = 15, DamageType = "Physical" }
        };
        _skills["trap"] = new SkillTreeDefinition
        {
            Id = "trap", Name = "Trap", Description = "Set a trap.", ClassId = "ranger", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 15, Cooldown = 25,
            Effect = new() { Damage = 20, DamageType = "Physical", StatusEffect = " immobilize", StatusDuration = 3 }
        };
        _skills["pet_summon"] = new SkillTreeDefinition
        {
            Id = "pet_summon", Name = "Summon Pet", Description = "Call a beast.", ClassId = "ranger", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 30, Cooldown = 60, Type = SkillType.Passive,
            Effect = new() { StatusEffect = "Summon" }
        };
        _skills["mortar"] = new SkillTreeDefinition
        {
            Id = "mortar", Name = "Mortar Shot", Description = "Explosive arrow.", ClassId = "ranger", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "pet_summon", ManaCost = 35, Cooldown = 20,
            Radius = 15, Effect = new() { Damage = 50, DamageType = "Physical" }
        };
        _skills["barrage"] = new SkillTreeDefinition
        {
            Id = "barrage", Name = "Barrage", Description = "Arrow storm.", ClassId = "ranger", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 25, Cooldown = 30,
            Effect = new() { Damage = 35, DamageType = "Physical" }
        };
        _skills["tracking"] = new SkillTreeDefinition
        {
            Id = "tracking", Name = "Tracking", Description = "Track enemies.", ClassId = "ranger", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 60,
            Effect = new() { StatusEffect = "Tracking", StatusDuration = 60 }
        };
        _skills["pathfinder"] = new SkillTreeDefinition
        {
            Id = "pathfinder", Name = "Pack Leader", Description = "Beast mastery.", ClassId = "ranger", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "pet_damage", Value = 30 }, new() { Stat = "pet_health", Value = 25 } }
        };
    }

    private void LoadMonkSkills()
    {
        _skillTrees["monk"] = new() { "palm_strike", "chi_blast", "flying_kick", "dragon_kick", "meditation", "chi_overflow", "palm_heal", "shadow_monk" };
        
        _skills["palm_strike"] = new SkillTreeDefinition
        {
            Id = "palm_strike", Name = "Palm Strike", Description = "Chi-powered blow.", ClassId = "monk", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 4, Range = 5,
            Effect = new() { Damage = 15, DamageType = "Physical" }
        };
        _skills["chi_blast"] = new SkillTreeDefinition
        {
            Id = "chi_blast", Name = "Chi Blast", Description = "Project chi.", ClassId = "monk", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "palm_strike", ManaCost = 15, Cooldown = 8, Range = 15,
            Effect = new() { Damage = 25, DamageType = "Energy" }
        };
        _skills["flying_kick"] = new SkillTreeDefinition
        {
            Id = "flying_kick", Name = "Flying Kick", Description = "Jump and kick.", ClassId = "monk", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "chi_blast", ManaCost = 20, Cooldown = 15,
            Effect = new() { Damage = 40, DamageType = "Physical" }
        };
        _skills["dragon_kick"] = new SkillTreeDefinition
        {
            Id = "dragon_kick", Name = "Dragon Kick", Description = "Powerful dragon kick.", ClassId = "monk", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "flying_kick", ManaCost = 35, Cooldown = 25,
            Radius = 15, Effect = new() { Damage = 55, DamageType = "Physical", StatusEffect = "Stun", StatusDuration = 2 }
        };
        _skills["meditation"] = new SkillTreeDefinition
        {
            Id = "meditation", Name = "Meditation", Description = "Recover chi.", ClassId = "monk", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 30, Type = SkillType.Passive,
            Effect = new() { StatusEffect = "ChiRegen", StatusDuration = 15 }
        };
        _skills["chi_overflow"] = new SkillTreeDefinition
        {
            Id = "chi_overflow", Name = "Chi Overflow", Description = "Chi overflow.", ClassId = "monk", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 30, Cooldown = 60,
            Effect = new() { StatusEffect = "Chi Surge", StatusDuration = 20 }
        };
        _skills["palm_heal"] = new SkillTreeDefinition
        {
            Id = "palm_heal", Name = "Healing Palm", Description = "Heal with chi.", ClassId = "monk", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 20, Cooldown = 30, Range = 10,
            Effect = new() { HealPercent = 25 }
        };
        _skills["shadow_monk"] = new SkillTreeDefinition
        {
            Id = "shadow_monk", Name = "Shadow Monk", Description = "Shadow technique mastery.", ClassId = "monk", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "critical_chance", Value = 8 }, new() { Stat = "chi", Value = 30 } }
        };
    }

    private void LoadBardSkills()
    {
        _skillTrees["bard"] = new() { "melody", "charm", "inspire", "lullaby", "a chord", "sonic_boom", "battle_song", "war_poet" };
        
        _skills["melody"] = new SkillTreeDefinition
        {
            Id = "melody", Name = "Melody", Description = "Basic melody.", ClassId = "bard", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 5,
            Effect = new() { StatusEffect = "Buff", StatusDuration = 20 }
        };
        _skills["charm"] = new SkillTreeDefinition
        {
            Id = "charm", Name = "Charm", Description = "Charm enemies.", ClassId = "bard", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "melody", ManaCost = 15, Cooldown = 30, Range = 15,
            Effect = new() { StatusEffect = "Charmed", StatusDuration = 10 }
        };
        _skills["inspire"] = new SkillTreeDefinition
        {
            Id = "inspire", Name = "Inspire", Description = "Inspire allies.", ClassId = "bard", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 15, Cooldown = 45,
            Effect = new() { StatusEffect = "Inspired", StatusDuration = 30 }
        };
        _skills["lullaby"] = new SkillTreeDefinition
        {
            Id = "lullaby", Name = "Lullaby", Description = "Put enemies to sleep.", ClassId = "bard", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "inspire", ManaCost = 20, Cooldown = 40, Radius = 15,
            Effect = new() { StatusEffect = "Asleep", StatusDuration = 8 }
        };
        _skills["a_chord"] = new SkillTreeDefinition
        {
            Id = "a_chord", Name = "A-Chord", Description = "Powerful chord.", ClassId = "bard", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "lullaby", ManaCost = 30, Cooldown = 25,
            Effect = new() { Damage = 30, DamageType = "Sonic" }
        };
        _skills["sonic_boom"] = new SkillTreeDefinition
        {
            Id = "sonic_boom", Name = "Sonic Boom", Description = "Devastating sound.", ClassId = "bard", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 40, Cooldown = 60, Radius = 20,
            Effect = new() { Damage = 45, DamageType = "Sonic", StatusEffect = "Stun", StatusDuration = 2 }
        };
        _skills["battle_song"] = new SkillTreeDefinition
        {
            Id = "battle_song", Name = "Battle Song", Description = "War anthem.", ClassId = "bard", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 25, Cooldown = 90, Type = SkillType.Aura,
            Effect = new() { StatusEffect = "BattleSong", StatusDuration = 60 }
        };
        _skills["war_poet"] = new SkillTreeDefinition
        {
            Id = "war_poet", Name = "War Poet", Description = "Battle bard mastery.", ClassId = "bard", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "buff_duration", Value = 30 }, new() { Stat = "ally_damage", Value = 20 } }
        };
    }

    private void LoadDruidSkills()
    {
        _skillTrees["druid"] = new() { "wrath", "moonfire", "regrowth", "entangling_roots", "starfall", "hurricane", "shapeshift", "moonkin" };
        
        _skills["wrath"] = new SkillTreeDefinition
        {
            Id = "wrath", Name = "Wrath", Description = "Nature's wrath.", ClassId = "druid", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 10, Cooldown = 5, Range = 18,
            Effect = new() { Damage = 15, DamageType = "Nature" }
        };
        _skills["moonfire"] = new SkillTreeDefinition
        {
            Id = "moonfire", Name = "Moonfire", Description = "Lunar bolt.", ClassId = "druid", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "wrath", ManaCost = 15, Cooldown = 8,
            Effect = new() { Damage = 20, DamageType = "Nature" }
        };
        _skills["regrowth"] = new SkillTreeDefinition
        {
            Id = "regrowth", Name = "Regrowth", Description = "Healing over time.", ClassId = "druid", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 20, Cooldown = 30,
            Effect = new() { HealPercent = 30, StatusEffect = "Regrowth", StatusDuration = 15 }
        };
        _skills["entangling_roots"] = new SkillTreeDefinition
        {
            Id = "entangling_roots", Name = "Entangling Roots", Description = "Root enemies.", ClassId = "druid", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "regrowth", ManaCost = 15, Cooldown = 20, Radius = 10,
            Effect = new() { StatusEffect = "Rooted", StatusDuration = 5 }
        };
        _skills["starfall"] = new SkillTreeDefinition
        {
            Id = "starfall", Name = "Starfall", Description = "Meteor shower.", ClassId = "druid", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "entangling_roots", ManaCost = 50, Cooldown = 60,
            Radius = 25, Effect = new() { Damage = 40, DamageType = "Nature" }
        };
        _skills["hurricane"] = new SkillTreeDefinition
        {
            Id = "hurricane", Name = "Hurricane", Description = "Area storm.", ClassId = "druid", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 40, Cooldown = 90, Radius = 20,
            Effect = new() { Damage = 25, DamageType = "Nature", StatusEffect = "Slow", StatusDuration = 8 }
        };
        _skills["shapeshift"] = new SkillTreeDefinition
        {
            Id = "shapeshift", Name = "Shapeshift", Description = "Transform into animal.", ClassId = "druid", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 30, Cooldown = 60,
            Effect = new() { StatusEffect = "Shapeshift", StatusDuration = 30 }
        };
        _skills["moonkin"] = new SkillTreeDefinition
        {
            Id = "moonkin", Name = "Moonkin Form", Description = "Celestial form.", ClassId = "druid", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "nature_damage", Value = 25 }, new() { Stat = "spell_damage", Value = 20 } }
        };
    }

    private void LoadShamanSkills()
    {
        _skillTrees["shaman"] = new() { "lightning_bolt", "earth_shield", "chain_heal", "totem", "storm", "purge", "blood_rite", "totem_shaman" };
        
        _skills["lightning_bolt"] = new SkillTreeDefinition
        {
            Id = "lightning_bolt", Name = "Lightning Bolt", Description = "Elemental bolt.", ClassId = "shaman", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 10, Cooldown = 5, Range = 20,
            Effect = new() { Damage = 18, DamageType = "Lightning" }
        };
        _skills["earth_shield"] = new SkillTreeDefinition
        {
            Id = "earth_shield", Name = "Earth Shield", Description = "Shield with earth.", ClassId = "shaman", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 20, Cooldown = 45,
            Effect = new() { ShieldPercent = 20 }
        };
        _skills["chain_heal"] = new SkillTreeDefinition
        {
            Id = "chain_heal", Name = "Chain Heal", Description = "Heal chain.", ClassId = "shaman", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "earth_shield", ManaCost = 25, Cooldown = 20,
            Effect = new() { HealPercent = 25 }
        };
        _skills["totem"] = new SkillTreeDefinition
        {
            Id = "totem", Name = "Totem", Description = "Place totem.", ClassId = "shaman", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 15, Cooldown = 30,
            Effect = new() { StatusEffect = "Totem", StatusDuration = 45 }
        };
        _skills["storm"] = new SkillTreeDefinition
        {
            Id = "storm", Name = "Storm", Description = "Call storm.", ClassId = "shaman", Tier = 2,
            Category = SkillCategory.Utility, RequiredSkill = "totem", ManaCost = 45, Cooldown = 60, Radius = 20,
            Effect = new() { Damage = 35, DamageType = "Lightning" }
        };
        _skills["blood_rite"] = new SkillTreeDefinition
        {
            Id = "blood_rite", Name = "Blood Rite", Description = "Sacrifice for power.", ClassId = "shaman", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 90,
            Effect = new() { StatusEffect = "BloodRage", StatusDuration = 20 }
        };
        _skills["purge"] = new SkillTreeDefinition
        {
            Id = "purge", Name = "Purge", Description = "Remove buffs.", ClassId = "shaman", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 20, Cooldown = 30,
            Effect = new() { StatusEffect = "Purge" }
        };
        _skills["totem_shaman"] = new SkillTreeDefinition
        {
            Id = "totem_shaman", Name = "Totem Master", Description = "Totem mastery.", ClassId = "shaman", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "totem_duration", Value = 40 }, new() { Stat = "aura_radius", Value = 25 } }
        };
    }

    private void LoadBerserkerSkills()
    {
        _skillTrees["berserker"] = new() { "fury", "rend", "charge", " execute", "bloodbath", "rage", "flurry", "marauder" };
        
        _skills["fury"] = new SkillTreeDefinition
        {
            Id = "fury", Name = "Fury", Description = "Enrage.", ClassId = "berserker", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 5, Cooldown = 3,
            Effect = new() { Damage = 12, DamageType = "Physical" }
        };
        _skills["rend"] = new SkillTreeDefinition
        {
            Id = "rend", Name = "Rend", Description = "Bleed wound.", ClassId = "berserker", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "fury", ManaCost = 10, Cooldown = 8,
            Effect = new() { Damage = 8, DamageType = "Physical", StatusEffect = "Bleed", StatusDuration = 10 }
        };
        _skills["charge"] = new SkillTreeDefinition
        {
            Id = "charge", Name = "Charge", Description = "Rushing charge.", ClassId = "berserker", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 12, Cooldown = 15,
            Effect = new() { Damage = 20, DamageType = "Physical", StatusEffect = "Stun", StatusDuration = 1 }
        };
        _skills["execute"] = new SkillTreeDefinition
        {
            Id = "execute", Name = "Execute", Description = "Finish blow.", ClassId = "berserker", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "charge", ManaCost = 20, Cooldown = 20,
            Effect = new() { DamagePercent = 250 }
        };
        _skills["bloodbath"] = new SkillTreeDefinition
        {
            Id = "bloodbath", Name = "Bloodbath", Description = "Heal from damage.", ClassId = "berserker", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 30,
            Effect = new() { HealPercent = 15 }
        };
        _skills["rage"] = new SkillTreeDefinition
        {
            Id = "rage", Name = "Rage", Description = "Rage mode.", ClassId = "berserker", Tier = 2,
            Category = SkillCategory.Utility, Type = SkillType.Toggle,
            Effect = new() { DamagePercent = 40 }
        };
        _skills["flurry"] = new SkillTreeDefinition
        {
            Id = "flurry", Name = "Flurry", Description = "Attack storm.", ClassId = "berserker", Tier = 2,
            Category = SkillCategory.Utility, ManaCost = 25, Cooldown = 20,
            Effect = new() { Damage = 10, DamageType = "Physical" }
        };
        _skills["marauder"] = new SkillTreeDefinition
        {
            Id = "marauder", Name = "Marauder", Description = "Savage warrior form.", ClassId = "berserker", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "lifesteal", Value = 20 }, new() { Stat = "damage", Value = 15 } }
        };
    }

    private void LoadTemplarSkills()
    {
        _skillTrees["templar"] = new() { "shield_bash", "holy_guardian", "blessing", "crusade", "righteous", "judgment", "sanctify", "guardian" };
        
        _skills["shield_bash"] = new SkillTreeDefinition
        {
            Id = "shield_bash", Name = "Shield Bash", Description = "Bash with shield.", ClassId = "templar", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 5,
            Effect = new() { Damage = 15, DamageType = "Physical", StatusEffect = "Stun", StatusDuration = 1 }
        };
        _skills["holy_guardian"] = new SkillTreeDefinition
        {
            Id = "holy_guardian", Name = "Holy Guardian", Description = "Divine protection.", ClassId = "templar", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 25, Cooldown = 60,
            Effect = new() { ShieldPercent = 40 }
        };
        _skills["blessing"] = new SkillTreeDefinition
        {
            Id = "blessing", Name = "Blessing", Description = "Bless an ally.", ClassId = "templar", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "holy_guardian", ManaCost = 30, Cooldown = 45, Range = 15,
            Effect = new() { StatusEffect = "Blessed", StatusDuration = 30 }
        };
        _skills["crusade"] = new SkillTreeDefinition
        {
            Id = "crusade", Name = "Crusade", Description = "Holy crusade.", ClassId = "templar", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 120,
            Effect = new() { StatusEffect = "Crusade", StatusDuration = 45 }
        };
        _skills["righteous"] = new SkillTreeDefinition
        {
            Id = "righteous", Name = "Righteous", Description = "Holy damage.", ClassId = "templar", Tier = 2,
            Category = SkillCategory.Utility, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "holy_damage", Value = 20 } }
        };
        _skills["judgment"] = new SkillTreeDefinition
        {
            Id = "judgment", Name = "Judgment", Description = "Divine judgment.", ClassId = "templar", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "blessing", ManaCost = 40, Cooldown = 30,
            Effect = new() { Damage = 35, DamageType = "Holy" }
        };
        _skills["sanctify"] = new SkillTreeDefinition
        {
            Id = "sanctify", Name = "Sanctify", Description = "Holy ground.", ClassId = "templar", Tier = 1,
            Category = SkillCategory.Utility, ManaCost = 35, Cooldown = 60, Radius = 15,
            Effect = new() { HealPercent = 20, StatusEffect = "Sanctified", StatusDuration = 20 }
        };
        _skills["guardian"] = new SkillTreeDefinition
        {
            Id = "guardian", Name = "Iron Guardian", Description = "Defensive mastery.", ClassId = "templar", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "damage_reduction", Value = 20 }, new() { Stat = "block", Value = 25 } }
        };
    }

    private void LoadWarlockSkills()
    {
        _skillTrees["warlock"] = new() { "corruption", "curse", "drain_life", "immolate", "unstable", "dark_pact", "summon_demon", "demonologist" };
        
        _skills["corruption"] = new SkillTreeDefinition
        {
            Id = "corruption", Name = "Corruption", Description = "Corrupt enemy.", ClassId = "warlock", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 10, Cooldown = 8,
            Effect = new() { Damage = 8, DamageType = "Dark", StatusEffect = "Corrupted", StatusDuration = 10 }
        };
        _skills["curse"] = new SkillTreeDefinition
        {
            Id = "curse", Name = "Curse", Description = "Curse enemy.", ClassId = "warlock", Tier = 2,
            Category = SkillCategory.Primary, RequiredSkill = "corruption", ManaCost = 15, Cooldown = 20,
            Effect = new() { StatusEffect = "Cursed", StatusDuration = 20 }
        };
        _skills["drain_life"] = new SkillTreeDefinition
        {
            Id = "drain_life", Name = "Drain Life", Description = "Drain enemy life.", ClassId = "warlock", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 12, Cooldown = 10, Range = 15,
            Effect = new() { Damage = 15, DamageType = "Dark", HealPercent = 50 }
        };
        _skills["immolate"] = new SkillTreeDefinition
        {
            Id = "immolate", Name = "Immolate", Description = "Burn target.", ClassId = "warlock", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "drain_life", ManaCost = 25, Cooldown = 15,
            Effect = new() { Damage = 30, DamageType = "Fire", StatusEffect = "Burning", StatusDuration = 8 }
        };
        _skills["unstable"] = new SkillTreeDefinition
        {
            Id = "unstable", Name = "Unstable", Description = "Explosive corruption.", ClassId = "warlock", Tier = 3,
            Category = SkillCategory.Secondary, RequiredSkill = "immolate", ManaCost = 40, Cooldown = 30,
            Radius = 15, Effect = new() { Damage = 50, DamageType = "Dark" }
        };
        _skills["dark_pact"] = new SkillTreeDefinition
        {
            Id = "dark_pact", Name = "Dark Pact", Description = "Drain mana.", ClassId = "warlock", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 60,
            Effect = new() { HealPercent = 30 }
        };
        _skills["summon_demon"] = new SkillTreeDefinition
        {
            Id = "summon_demon", Name = "Summon Demon", Description = "Summon demon minion.", ClassId = "warlock", Tier = 2,
            Category = SkillCategory.Utility, RequiredSkill = "dark_pact", ManaCost = 50, Cooldown = 120,
            Effect = new() { StatusEffect = "Summon" }
        };
        _skills["demonologist"] = new SkillTreeDefinition
        {
            Id = "demonologist", Name = "Demonologist", Description = "Demon mastery.", ClassId = "warlock", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "demon_damage", Value = 30 }, new() { Stat = "demon_health", Value = 30 } }
        };
    }

    private void LoadGuardianSkills()
    {
        _skillTrees["guardian"] = new() { "taunt", "shield_wall", "intervene", "steadfast", "shield_bash", "aegis", "bulwark", "sentinel" };
        
        _skills["taunt"] = new SkillTreeDefinition
        {
            Id = "taunt", Name = "Taunt", Description = "Force enemy attack.", ClassId = "guardian", Tier = 1,
            Category = SkillCategory.Primary, ManaCost = 8, Cooldown = 10, Range = 15,
            Effect = new() { StatusEffect = "Taunt", StatusDuration = 5 }
        };
        _skills["shield_wall"] = new SkillTreeDefinition
        {
            Id = "shield_wall", Name = "Shield Wall", Description = "Maximum defense.", ClassId = "guardian", Tier = 1,
            Category = SkillCategory.Secondary, ManaCost = 30, Cooldown = 90,
            Effect = new() { ShieldPercent = 75, StatusDuration = 8 }
        };
        _skills["intervene"] = new SkillTreeDefinition
        {
            Id = "intervene", Name = "Intervene", Description = "Protect ally.", ClassId = "guardian", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "shield_wall", ManaCost = 20, Cooldown = 25, Range = 20,
            Effect = new() { ShieldPercent = 40 }
        };
        _skills["steadfast"] = new SkillTreeDefinition
        {
            Id = "steadfast", Name = "Steadfast", Description = "Cannot be moved.", ClassId = "guardian", Tier = 1,
            Category = SkillCategory.Utility, Cooldown = 45,
            Effect = new() { StatusEffect = "Unmovable", StatusDuration = 10 }
        };
        _skills["shield_bash"] = new SkillTreeDefinition
        {
            Id = "shield_bash", Name = "Shield Bash", Description = "Bash with shield.", ClassId = "guardian", Tier = 2,
            Category = SkillCategory.Utility, RequiredSkill = "steadfast", ManaCost = 15, Cooldown = 12,
            Effect = new() { Damage = 20, DamageType = "Physical", StatusEffect = "Stun", StatusDuration = 2 }
        };
        _skills["aegis"] = new SkillTreeDefinition
        {
            Id = "aegis", Name = "Aegis", Description = "Holy shield.", ClassId = "guardian", Tier = 2,
            Category = SkillCategory.Secondary, RequiredSkill = "intervene", ManaCost = 35, Cooldown = 60,
            Effect = new() { ShieldPercent = 50, StatusDuration = 20 }
        };
        _skills["bulwark"] = new SkillTreeDefinition
        {
            Id = "bulwark", Name = "Bulwark", Description = "Fortified defense.", ClassId = "guardian", Tier = 1,
            Category = SkillCategory.Utility, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "armor", Value = 30 }, new() { Stat = "health", Value = 25 } }
        };
        _skills["sentinel"] = new SkillTreeDefinition
        {
            Id = "sentinel", Name = "Sentinel", Description = "Eternal guardian.", ClassId = "guardian", Tier = 1,
            Category = SkillCategory.SubClass, RequiredLevel = 30, Type = SkillType.Passive,
            Bonuses = new() { new() { Stat = "damage_reduction", Value = 25 }, new() { Stat = "armor", Value = 50 } }
        };
    }

    public SkillTreeDefinition? GetSkill(string skillId)
    {
        return _skills.TryGetValue(skillId, out var skill) ? skill : null;
    }

    public List<SkillTreeDefinition> GetSkillTree(string classId)
    {
        var result = new List<SkillTreeDefinition>();
        if (_skillTrees.TryGetValue(classId, out var tree))
        {
            foreach (var skillId in tree)
            {
                if (_skills.TryGetValue(skillId, out var skill))
                    result.Add(skill);
            }
        }
        return result;
    }

    public List<SkillTreeDefinition> GetAvailableSkills(string classId, int characterLevel, List<string> learnedSkills)
    {
        var available = new List<SkillTreeDefinition>();
        
        if (!_skillTrees.TryGetValue(classId, out var tree)) return available;
        
        foreach (var skillId in tree)
        {
            if (!_skills.TryGetValue(skillId, out var skill)) continue;
            if (skill.RequiredLevel > characterLevel) continue;
            if (!string.IsNullOrEmpty(skill.RequiredSkill) && !learnedSkills.Contains(skill.RequiredSkill)) continue;
            if (learnedSkills.Contains(skillId)) continue;
            
            available.Add(skill);
        }
        
        return available;
    }

    public bool CanLearnSkill(string skillId, int characterLevel, List<string> learnedSkills)
    {
        if (!_skills.TryGetValue(skillId, out var skill)) return false;
        if (skill.RequiredLevel > characterLevel) return false;
        if (!string.IsNullOrEmpty(skill.RequiredSkill) && !learnedSkills.Contains(skill.RequiredSkill)) return false;
        
        return true;
    }

    public void ApplySkillBonus(string skillId, CharacterData character)
    {
        if (!_skills.TryGetValue(skillId, out var skill)) return;
        
        if (skill.Category == SkillCategory.SubClass && !string.IsNullOrEmpty(skill.Name))
        {
            character.SubClassProgress.LearnedSkills.Add(skillId);
        }
        else
        {
            character.BaseClassProgress.LearnedSkills.Add(skillId);
        }
    }
}