using System;
using System.Collections.Generic;

namespace FallenEmpire.Client.GameData;

public class TrialDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string ClassId { get; set; } = "";
    public int RequiredLevel { get; set; } = 30;
    public string BiomeId { get; set; } = "";
    public List<string> RequiredQuests { get; set; } = new();
    public List<TrialObjective> Objectives { get; set; } = new();
    public List<TrialReward> Rewards { get; set; } = new();
}

public class TrialObjective
{
    public string Type { get; set; } = "";
    public string TargetId { get; set; } = "";
    public int Count { get; set; } = 1;
    public string Description { get; set; } = "";
}

public class TrialReward
{
    public string Type { get; set; } = "";
    public string ItemId { get; set; } = "";
    public int Amount { get; set; } = 1;
    public string StatBonus { get; set; } = "";
    public int BonusValue { get; set; } = 0;
}

public class AscendancyData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string ClassId { get; set; } = "";
    public int RequiredLevel { get; set; } = 70;
    public string RequiredTrial { get; set; } = "";
    public List<AscendancyBonus> Bonuses { get; set; } = new();
    public bool IsUnlocked { get; set; } = false;
}

public class AscendancyBonus
{
    public string Stat { get; set; } = "";
    public int Value { get; set; } = 0;
    public string Description { get; set; } = "";
}

public class AscendancyManager
{
    private static AscendancyManager? _instance;
    public static AscendancyManager Instance => _instance ??= new AscendancyManager();

    private Dictionary<string, TrialDefinition> _trials = new();
    private Dictionary<string, AscendancyData> _ascendancies = new();
    private bool _initialized;

    private AscendancyManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        
        LoadTrials();
        LoadAscendancies();
    }

    private void LoadTrials()
    {
        _trials["trial_of_fury"] = new TrialDefinition
        {
            Id = "trial_of_fury",
            Name = "Trial of Fury",
            Description = "Prove your rage by defeating the Fury Elementals in the Ember Pits.",
            ClassId = "barbarian",
            RequiredLevel = 30,
            BiomeId = "scorched_lands",
            Objectives = new()
            {
                new() { Type = "Kill", TargetId = "fury_elemental", Count = 10, Description = "Defeat 10 Fury Elementals" },
                new() { Type = "Survive", TargetId = "fury_wave", Count = 3, Description = "Survive 3 waves of enemies" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "strength", BonusValue = 5 }
            }
        };

        _trials["trial_of_stone"] = new TrialDefinition
        {
            Id = "trial_of_stone",
            Name = "Trial of Stone",
            Description = "Stand undefeated against the mountain's assault.",
            ClassId = "barbarian",
            RequiredLevel = 30,
            BiomeId = "stone_peaks",
            Objectives = new()
            {
                new() { Type = "Survive", TargetId = "stone_wave", Count = 5, Description = "Survive 5 waves without falling" },
                new() { Type = "Block", TargetId = "boulder", Count = 50, Description = "Block 50 attacks" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "vitality", BonusValue = 5 }
            }
        };

        _trials["trial_of_light"] = new TrialDefinition
        {
            Id = "trial_of_light",
            Name = "Trial of Light",
            Description = "Bring light to the darkness and cleanse the corruption.",
            ClassId = "paladin",
            RequiredLevel = 30,
            BiomeId = "sacred_groves",
            Objectives = new()
            {
                new() { Type = "Cleanse", TargetId = "corruption", Count = 5, Description = "Cleanse 5 corruption pits" },
                new() { Type = "Kill", TargetId = "shadow_beast", Count = 15, Description = "Defeat 15 shadow beasts" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "wisdom", BonusValue = 5 }
            }
        };

        _trials["trial_of_justice"] = new TrialDefinition
        {
            Id = "trial_of_justice",
            Name = "Trial of Justice",
            Description = "Judgement comes to all who wander from the light.",
            ClassId = "paladin",
            RequiredLevel = 30,
            BiomeId = "shadow_realm",
            Objectives = new()
            {
                new() { Type = "Kill", TargetId = "heretic", Count = 20, Description = "Defeat 20 heretics" },
                new() { Type = "Smite", TargetId = "dark_lord", Count = 1, Description = "Smite the Dark Lord" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "strength", BonusValue = 5 }
            }
        };

        _trials["trial_of_undeath"] = new TrialDefinition
        {
            Id = "trial_of_undeath",
            Name = "Trial of Undeath",
            Description = "Embrace death and rise again as one of the undying.",
            ClassId = "necromancer",
            RequiredLevel = 30,
            BiomeId = "crypts_of_mortality",
            Objectives = new()
            {
                new() { Type = "Raise", TargetId = "skeleton", Count = 10, Description = "Raise 10 skeleton warriors" },
                new() { Type = "Command", TargetId = "lich", Count = 3, Description = "Command 3 liches" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "intelligence", BonusValue = 5 }
            }
        };

        _trials["trial_of_souls"] = new TrialDefinition
        {
            Id = "trial_of_souls",
            Name = "Trial of Souls",
            Description = "Master the spirits that haunt the realm.",
            ClassId = "necromancer",
            RequiredLevel = 30,
            BiomeId = "spirit_realm",
            Objectives = new()
            {
                new() { Type = "Bind", TargetId = "ghost", Count = 15, Description = "Bind 15 ghosts" },
                new() { Type = "Command", TargetId = "soul_dragon", Count = 1, Description = "Command the Soul Dragon" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "wisdom", BonusValue = 5 }
            }
        };

        _trials["trial_of_flames"] = new TrialDefinition
        {
            Id = "trial_of_flames",
            Name = "Trial of Flames",
            Description = "Walk through fire and emerge unscathed.",
            ClassId = "wizard",
            RequiredLevel = 30,
            BiomeId = "inferno_pits",
            Objectives = new()
            {
                new() { Type = "Cast", TargetId = "fireball", Count = 50, Description = "Cast 50 fireballs" },
                new() { Type = "Survive", TargetId = "lava_wave", Count = 3, Description = "Survive 3 lava waves" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "intelligence", BonusValue = 5 }
            }
        };

        _trials["trial_of_frost"] = new TrialDefinition
        {
            Id = "trial_of_frost",
            Name = "Trial of Frost",
            Description = "Chill the fires of your enemies.",
            ClassId = "wizard",
            RequiredLevel = 30,
            BiomeId = "frozen_wastes",
            Objectives = new()
            {
                new() { Type = "Freeze", TargetId = "enemy", Count = 30, Description = "Freeze 30 enemies" },
                new() { Type = "Survive", TargetId = "blizzard", Count = 2, Description = "Survive 2 blizzards" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "wisdom", BonusValue = 5 }
            }
        };

        _trials["trial_of_shadows"] = new TrialDefinition
        {
            Id = "trial_of_shadows",
            Name = "Trial of Shadows",
            Description = "Become one with the shadows.",
            ClassId = "rogue",
            RequiredLevel = 30,
            BiomeId = "shadow_market",
            Objectives = new()
            {
                new() { Type = "Stealth", TargetId = "stealth_kill", Count = 25, Description = "Kill 25 enemies while stealthed" },
                new() { Type = "Pick", TargetId = "lock", Count = 10, Description = "Pick 10 locks" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "dexterity", BonusValue = 5 }
            }
        };

        _trials["trial_of_illusion"] = new TrialDefinition
        {
            Id = "trial_of_illusion",
            Name = "Trial of Illusion",
            Description = "Master the art of deception.",
            ClassId = "rogue",
            RequiredLevel = 30,
            BiomeId = "mirage_gardens",
            Objectives = new()
            {
                new() { Type = "Dodge", TargetId = "illusion_attack", Count = 50, Description = "Dodge 50 attacks" },
                new() { Type = "Create", TargetId = "mirror_image", Count = 5, Description = "Create 5 mirror images" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "wisdom", BonusValue = 5 }
            }
        };

        _trials["trial_of_the_wild"] = new TrialDefinition
        {
            Id = "trial_of_the_wild",
            Name = "Trial of the Wild",
            Description = "Bond with the creatures of the wild.",
            ClassId = "ranger",
            RequiredLevel = 30,
            BiomeId = "wild_forests",
            Objectives = new()
            {
                new() { Type = "Tame", TargetId = "beast", Count = 5, Description = "Tame 5 beasts" },
                new() { Type = "Hunt", TargetId = "mega_beast", Count = 1, Description = "Hunt the mega beast" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "dexterity", BonusValue = 5 }
            }
        };

        _trials["trial_of_precision"] = new TrialDefinition
        {
            Id = "trial_of_precision",
            Name = "Trial of Precision",
            Description = "A true marksman never misses.",
            ClassId = "ranger",
            RequiredLevel = 30,
            BiomeId = "crystal_peaks",
            Objectives = new()
            {
                new() { Type = "Headshot", TargetId = "enemy", Count = 50, Description = "Land 50 headshots" },
                new() { Type = "Long_Range", TargetId = "target", Count = 10, Description = "Hit 10 targets at extreme range" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "dexterity", BonusValue = 5 }
            }
        };

        _trials["trial_of_song"] = new TrialDefinition
        {
            Id = "trial_of_song",
            Name = "Trial of Song",
            Description = "Compose a song that moves the souls of warriors.",
            ClassId = "bard",
            RequiredLevel = 30,
            BiomeId = "enchanted_forest",
            Objectives = new()
            {
                new() { Type = "Buff", TargetId = "ally", Count = 30, Description = "Buff 30 allies" },
                new() { Type = "Perform", TargetId = "song", Count = 10, Description = "Perform 10 songs" }
            },
            Rewards = new()
            {
                new() { Type = "SkillPoint", BonusValue = 1 },
                new() { Type = "Stat", StatBonus = "wisdom", BonusValue = 5 }
            }
        };

        foreach (var classTrial in GetClassSpecificTrials())
        {
            if (!_trials.ContainsKey(classTrial.Id))
            {
                _trials[classTrial.Id] = classTrial;
            }
        }
    }

    private List<TrialDefinition> GetClassSpecificTrials()
    {
        return new List<TrialDefinition>
        {
            new() { Id = "trial_of_shadow", Name = "Trial of Shadow", Description = "Master the shadows within.", ClassId = "monk", RequiredLevel = 30 },
            new() { Id = "trial_of_enlightenment", Name = "Trial of Enlightenment", Description = "Achieve true enlightenment.", ClassId = "monk", RequiredLevel = 30 },
            new() { Id = "trial_of_charms", Name = "Trial of Charms", Description = "Charm the masses.", ClassId = "bard", RequiredLevel = 30 },
            new() { Id = "trial_of_stars", Name = "Trial of Stars", Description = "Reach for the stars.", ClassId = "druid", RequiredLevel = 30 },
            new() { Id = "trial_of_beasts", Name = "Trial of Beasts", Description = "Become one with the beasts.", ClassId = "druid", RequiredLevel = 30 },
            new() { Id = "trial_of_totems", Name = "Trial of Totems", Description = "Master the elements.", ClassId = "shaman", RequiredLevel = 30 },
            new() { Id = "trial_of_blood", Name = "Trial of Blood", Description = "Sacrifice for power.", ClassId = "shaman", RequiredLevel = 30 },
            new() { Id = "trial_of_carnage", Name = "Trial of Carnage", Description = "Unleash unending fury.", ClassId = "berserker", RequiredLevel = 30 },
            new() { Id = "trial_of_bloodshed", Name = "Trial of Bloodshed", Description = "Spill blood without end.", ClassId = "berserker", RequiredLevel = 30 },
            new() { Id = "trial_of_faith", Name = "Trial of Faith", Description = "Faith is your shield.", ClassId = "templar", RequiredLevel = 30 },
            new() { Id = "trial_of_demons", Name = "Trial of Demons", Description = "Command infernal forces.", ClassId = "warlock", RequiredLevel = 30 },
            new() { Id = "trial_of_curses", Name = "Trial of Curses", Description = "Curse all who oppose.", ClassId = "warlock", RequiredLevel = 30 },
            new() { Id = "trial_of_eternity", Name = "Trial of Eternity", Description = "Stand eternal.", ClassId = "guardian", RequiredLevel = 30 },
            new() { Id = "trial_of_wards", Name = "Trial of Wards", Description = "Protect all.", ClassId = "guardian", RequiredLevel = 30 }
        };
    }

    private void LoadAscendancies()
    {
        _ascendancies["exalted"] = new AscendancyData
        {
            Id = "exalted",
            Name = "Exalted",
            Description = "Transcend mortality and gain divine power. Complete all 4 Trials at level 70.",
            RequiredLevel = 70,
            Bonuses = new()
            {
                new() { Stat = "all_attributes", Value = 10, Description = "+10 to all attributes" },
                new() { Stat = "damage", Value = 15, Description = "+15% damage" },
                new() { Stat = "health", Value = 50, Description = "+50 health" },
                new() { Stat = "mana", Value = 50, Description = "+50 mana" }
            }
        };

        _ascendancies["mythic"] = new AscendancyData
        {
            Id = "mythic",
            Name = "Mythic",
            Description = "Achieve legendary status beyond mortal limits. Reach level 80 with maxed subclass.",
            RequiredLevel = 80,
            RequiredTrial = "exalted",
            Bonuses = new()
            {
                new() { Stat = "all_attributes", Value = 15, Description = "+15 to all attributes" },
                new() { Stat = "critical_chance", Value = 10, Description = "+10% critical chance" },
                new() { Stat = "health", Value = 75, Description = "+75 health" },
                new() { Stat = "mana", Value = 75, Description = "+75 mana" }
            }
        };

        _ascendancies["eternal"] = new AscendancyData
        {
            Id = "eternal",
            Name = "Eternal",
            Description = "Become one with the Elder Gods. Defeat all 13 Elder Gods in their realms.",
            RequiredLevel = 90,
            RequiredTrial = "mythic",
            Bonuses = new()
            {
                new() { Stat = "all_attributes", Value = 25, Description = "+25 to all attributes" },
                new() { Stat = "damage", Value = 25, Description = "+25% damage" },
                new() { Stat = "health", Value = 100, Description = "+100 health" },
                new() { Stat = "mana", Value = 100, Description = "+100 mana" }
            }
        };
    }

    public TrialDefinition? GetTrial(string trialId)
    {
        return _trials.TryGetValue(trialId, out var trial) ? trial : null;
    }

    public List<TrialDefinition> GetTrialsForClass(string classId)
    {
        var result = new List<TrialDefinition>();
        foreach (var trial in _trials.Values)
        {
            if (trial.ClassId.Equals(classId, StringComparison.OrdinalIgnoreCase))
            {
                result.Add(trial);
            }
        }
        return result;
    }

    public AscendancyData? GetAscendancy(string ascendancyId)
    {
        return _ascendancies.TryGetValue(ascendancyId, out var ascendancy) ? ascendancy : null;
    }

    public List<AscendancyData> GetAllAscendancies()
    {
        return new List<AscendancyData>(_ascendancies.Values);
    }

    public bool CanUnlockTrial(string trialId, CharacterData character)
    {
        if (!_trials.TryGetValue(trialId, out var trial)) return false;
        
        if (character.Level < trial.RequiredLevel) return false;
        
        if (!character.CharacterClass.Equals(trial.ClassId, StringComparison.OrdinalIgnoreCase)) return false;
        
        foreach (var reqQuest in trial.RequiredQuests)
        {
            if (!character.CompletedQuests.Contains(reqQuest)) return false;
        }
        
        return true;
    }

    public bool CanUnlockAscendancy(string ascendancyId, CharacterData character)
    {
        if (!_ascendancies.TryGetValue(ascendancyId, out var ascendancy)) return false;
        
        if (character.Level < ascendancy.RequiredLevel) return false;
        
        if (!string.IsNullOrEmpty(ascendancy.RequiredTrial))
        {
            if (!character.UnlockedAscendancies.Contains(ascendancy.RequiredTrial)) return false;
        }
        
        if (!string.IsNullOrEmpty(ascendancy.ClassId))
        {
            if (!character.CharacterClass.Equals(ascendancy.ClassId, StringComparison.OrdinalIgnoreCase)) return false;
        }
        
        return true;
    }

    public void UnlockTrial(string trialId, CharacterData character)
    {
        if (!_trials.TryGetValue(trialId, out var trial)) return;
        
        foreach (var reward in trial.Rewards)
        {
            if (reward.Type == "SkillPoint")
            {
                character.BaseClassProgress.SkillPoints += reward.Amount;
            }
            else if (reward.Type == "Stat")
            {
                ApplyStatBonus(character, reward.StatBonus, reward.BonusValue);
            }
            else if (reward.Type == "Item")
            {
                if (!character.Inventory.ContainsKey(reward.ItemId))
                    character.Inventory[reward.ItemId] = 0;
                character.Inventory[reward.ItemId] += reward.Amount;
            }
        }
        
        if (!character.CompletedQuests.Contains(trialId))
        {
            character.CompletedQuests.Add(trialId);
        }
    }

    private void ApplyStatBonus(CharacterData character, string stat, int value)
    {
        switch (stat.ToLower())
        {
            case "strength":
                character.Attributes.StrengthBonus += value;
                character.Stats.PhysicalDamage += value * 2;
                break;
            case "dexterity":
                character.Attributes.DexterityBonus += value;
                character.Stats.Evasion += value * 2;
                break;
            case "intelligence":
                character.Attributes.IntelligenceBonus += value;
                character.Stats.SpellDamage += value * 2;
                break;
            case "vitality":
                character.Attributes.VitalityBonus += value;
                character.Stats.MaxHealth += value * 10;
                break;
            case "wisdom":
                character.Attributes.WisdomBonus += value;
                character.Stats.ManaRegen += value * 2;
                break;
        }
    }
}