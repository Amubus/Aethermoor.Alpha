using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.GameData;

public class CharacterData
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = "";
    public string CharacterClass { get; set; } = "";
    public string SubClass { get; set; } = "";
    public int Level { get; set; } = 1;
    public int Experience { get; set; } = 0;
    public int ExperienceToNextLevel { get; set; } = 1000;
    public float Health { get; set; } = 100;
    public float MaxHealth { get; set; } = 100;
    public float Mana { get; set; } = 100;
    public float MaxMana { get; set; } = 100;
    public string CurrentZone { get; set; } = "verdant_grove";
    public Vector2 Position { get; set; } = new Vector2(1000, 1800);
    public DateTime CreatedAt { get; set; } = DateTime.Now;
    public DateTime LastPlayedAt { get; set; } = DateTime.Now;
    public int PlayTimeMinutes { get; set; } = 0;
    public int Gold { get; set; } = 100;
    
    public AttributePoints Attributes { get; set; } = new();
    public CombatStats Stats { get; set; } = new();
    
    public ClassProgression BaseClassProgress { get; set; } = new();
    public ClassProgression SubClassProgress { get; set; } = new();
    
    public List<string> UnlockedSkills { get; set; } = new();
    public List<string> CompletedQuests { get; set; } = new();
    public List<string> UnlockedAscendancies { get; set; } = new();
    public Dictionary<string, int> Inventory { get; set; } = new();
    public List<FactionStanding> Factions { get; set; } = new();
}

public class AttributePoints
{
    public int Strength { get; set; } = 10;
    public int Dexterity { get; set; } = 10;
    public int Intelligence { get; set; } = 10;
    public int Vitality { get; set; } = 10;
    public int Wisdom { get; set; } = 10;
    
    public int StrengthBonus { get; set; } = 0;
    public int DexterityBonus { get; set; } = 0;
    public int IntelligenceBonus { get; set; } = 0;
    public int VitalityBonus { get; set; } = 0;
    public int WisdomBonus { get; set; } = 0;
}

public class CombatStats
{
    public float Health { get; set; } = 100;
    public float MaxHealth { get; set; } = 100;
    public float Mana { get; set; } = 100;
    public float MaxMana { get; set; } = 100;
    public float CriticalChance { get; set; } = 5;
    public float CriticalDamage { get; set; } = 150;
    public float Armor { get; set; } = 0;
    public float Evasion { get; set; } = 0;
    public float PhysicalDamage { get; set; } = 10;
    public float SpellDamage { get; set; } = 10;
    public float AttackSpeed { get; set; } = 100;
    public float CastSpeed { get; set; } = 100;
    public float MovementSpeed { get; set; } = 100;
    public float LifeSteal { get; set; } = 0;
    public float ManaRegen { get; set; } = 10;
}

public class ClassProgression
{
    public string ClassId { get; set; } = "";
    public int Level { get; set; } = 1;
    public int SkillPoints { get; set; } = 0;
    public int AttributePointsSpent { get; set; } = 0;
    public bool AscendancyUnlocked { get; set; } = false;
    public List<string> LearnedSkills { get; set; } = new();
}

public class FactionStanding
{
    public string FactionId { get; set; } = "";
    public int Standing { get; set; } = 0;
    public string Rank { get; set; } = "Neutral";
}

public class CharacterManager
{
    private static CharacterManager? _instance;
    public static CharacterManager Instance => _instance ??= new CharacterManager();

    private List<CharacterData> _characters = new();
    private CharacterData? _currentCharacter;
    private bool _initialized;

    public IReadOnlyList<CharacterData> Characters => _characters;
    public CharacterData? CurrentCharacter => _currentCharacter;

    private CharacterManager() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
    }

    public bool CreateCharacter(string name, string characterClass)
    {
        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(characterClass))
            return false;

        if (_characters.Exists(c => c.Name.Equals(name, StringComparison.OrdinalIgnoreCase)))
            return false;

        var character = new CharacterData
        {
            Name = name,
            CharacterClass = characterClass,
            Level = 1,
            Experience = 0,
            ExperienceToNextLevel = GetExperienceForLevel(2),
            CurrentZone = "verdant_grove",
            Position = new Vector2(1000, 1800)
        };

        character.BaseClassProgress.ClassId = characterClass;
        character.BaseClassProgress.SkillPoints = 1;
        
        var classStats = GetClassBaseStats(characterClass);
        character.MaxHealth = classStats.baseHealth;
        character.Health = character.MaxHealth;
        character.MaxMana = classStats.baseMana;
        character.Mana = character.MaxMana;
        
        character.Attributes.Strength = classStats.startingAttributes.strength;
        character.Attributes.Dexterity = classStats.startingAttributes.dexterity;
        character.Attributes.Intelligence = classStats.startingAttributes.intelligence;
        character.Attributes.Vitality = classStats.startingAttributes.vitality;
        character.Attributes.Wisdom = classStats.startingAttributes.wisdom;

        character.Stats.CriticalChance = 5f;
        character.Stats.CriticalDamage = 150f;
        
        _characters.Add(character);
        return true;
    }

    public bool SelectSubClass(string characterId, string subClass)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character == null) return false;
        
        character.SubClass = subClass;
        character.SubClassProgress.ClassId = subClass;
        character.SubClassProgress.Level = 1;
        character.SubClassProgress.SkillPoints += 1;
        
        var subClassStats = GetSubClassStats(subClass);
        character.Stats.CriticalChance += subClassStats.critical_chance;
        character.Stats.PhysicalDamage += subClassStats.physical_damage;
        character.Stats.Armor += subClassStats.armor;
        character.Stats.Evasion += subClassStats.evasion;
        character.Stats.LifeSteal += subClassStats.lifesteal;
        
        character.Attributes.Strength += subClassStats.strength;
        character.Attributes.Dexterity += subClassStats.dexterity;
        character.Attributes.Intelligence += subClassStats.intelligence;
        character.Attributes.Vitality += subClassStats.vitality;
        character.Attributes.Wisdom += subClassStats.wisdom;
        
        return true;
    }

    public bool UnlockAscendancy(string characterId, string ascendancy)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character == null) return false;
        
        if (!character.UnlockedAscendancies.Contains(ascendancy))
        {
            character.UnlockedAscendancies.Add(ascendancy);
            
            var ascendancyBonus = GetAscendancyBonus(ascendancy);
            character.Attributes.StrengthBonus += ascendancyBonus.all_attributes;
            character.Attributes.DexterityBonus += ascendancyBonus.all_attributes;
            character.Attributes.IntelligenceBonus += ascendancyBonus.all_attributes;
            character.Attributes.VitalityBonus += ascendancyBonus.all_attributes;
            character.Attributes.WisdomBonus += ascendancyBonus.all_attributes;
            character.Stats.PhysicalDamage += ascendancyBonus.damage;
            character.Stats.SpellDamage += ascendancyBonus.damage;
            character.Stats.MaxHealth += ascendancyBonus.health;
            character.Stats.MaxMana += ascendancyBonus.mana;
            return true;
        }
        return false;
    }

    public bool AllocateAttributePoint(string characterId, string attribute, int amount)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character == null) return false;
        
        var availablePoints = GetAvailableAttributePoints(character);
        if (availablePoints <= 0) return false;
        
        var attrToSpend = Math.Min(amount, availablePoints);
        
        switch (attribute.ToLower())
        {
            case "strength":
                character.Attributes.Strength += attrToSpend;
                character.Stats.PhysicalDamage += attrToSpend * 2;
                break;
            case "dexterity":
                character.Attributes.Dexterity += attrToSpend;
                character.Stats.Evasion += attrToSpend * 2;
                character.Stats.AttackSpeed += attrToSpend * 1;
                break;
            case "intelligence":
                character.Attributes.Intelligence += attrToSpend;
                character.Stats.SpellDamage += attrToSpend * 2;
                character.Mana = character.MaxMana;
                break;
            case "vitality":
                character.Attributes.Vitality += attrToSpend;
                character.MaxHealth += attrToSpend * 10;
                character.Health += attrToSpend / 2;
                break;
            case "wisdom":
                character.Attributes.Wisdom += attrToSpend;
                character.Stats.ManaRegen += attrToSpend * 2;
                character.MaxMana += attrToSpend * 5;
                character.Mana += attrToSpend / 2;
                break;
            default:
                return false;
        }
        
        if (character.BaseClassProgress.AttributePointsSpent >= 0)
            character.BaseClassProgress.AttributePointsSpent += attrToSpend;
        else
            character.BaseClassProgress.AttributePointsSpent = attrToSpend;
            
        return true;
    }

    public int GetAvailableAttributePoints(CharacterData character)
    {
        var basePoints = character.Level + character.Attributes.StrengthBonus + character.Attributes.DexterityBonus + 
                     character.Attributes.IntelligenceBonus + character.Attributes.VitalityBonus + 
                     character.Attributes.WisdomBonus;
        var spent = character.BaseClassProgress.AttributePointsSpent;
        return basePoints - spent;
    }

    public int GetAvailableSkillPoints(CharacterData character, bool isSubClass = false)
    {
        if (isSubClass)
        {
            return character.SubClassProgress.SkillPoints;
        }
        return character.BaseClassProgress.SkillPoints;
    }

    public bool AllocateSkillPoint(string characterId, string skillId, bool isSubClass = false)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character == null) return false;
        
        var availablePoints = GetAvailableSkillPoints(character, isSubClass);
        if (availablePoints <= 0) return false;
        
        if (isSubClass)
        {
            if (!character.SubClassProgress.LearnedSkills.Contains(skillId))
            {
                character.SubClassProgress.LearnedSkills.Add(skillId);
                character.SubClassProgress.SkillPoints--;
                return true;
            }
        }
        else
        {
            if (!character.BaseClassProgress.LearnedSkills.Contains(skillId))
            {
                character.BaseClassProgress.LearnedSkills.Add(skillId);
                character.BaseClassProgress.SkillPoints--;
                return true;
            }
        }
        
        return false;
    }

    public bool DeleteCharacter(string characterId)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character != null)
        {
            _characters.Remove(character);
            return true;
        }
        return false;
    }

    public bool SelectCharacter(string characterId)
    {
        var character = _characters.Find(c => c.Id == characterId);
        if (character != null)
        {
            _currentCharacter = character;
            character.LastPlayedAt = DateTime.Now;
            return true;
        }
        return false;
    }

    public bool IsNameUnique(string name)
    {
        return !_characters.Exists(c => c.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
    }

    public void AddExperience(int amount)
    {
        if (_currentCharacter == null) return;
        
        _currentCharacter.Experience += amount;
        while (_currentCharacter.Experience >= _currentCharacter.ExperienceToNextLevel && _currentCharacter.Level < 100)
        {
            LevelUp();
        }
    }

    private void LevelUp()
    {
        if (_currentCharacter == null) return;
        
        _currentCharacter.Level++;
        _currentCharacter.Experience -= _currentCharacter.ExperienceToNextLevel;
        _currentCharacter.ExperienceToNextLevel = GetExperienceForLevel(_currentCharacter.Level + 1);
        
        var classStat = GetClassBaseStats(_currentCharacter.CharacterClass);
        _currentCharacter.MaxHealth += classStat.healthPerLevel;
        _currentCharacter.Health = _currentCharacter.MaxHealth;
        
        var manaStat = GetClassBaseStats(_currentCharacter.CharacterClass);
        _currentCharacter.MaxMana += manaStat.manaPerLevel;
        _currentCharacter.Mana = _currentCharacter.MaxMana;
        
        _currentCharacter.BaseClassProgress.SkillPoints++;
        
        if (_currentCharacter.Level % 5 == 0)
        {
            _currentCharacter.Stats.CriticalChance += 1;
        }
        
        if (!string.IsNullOrEmpty(_currentCharacter.SubClass))
        {
            _currentCharacter.SubClassProgress.SkillPoints++;
        }
    }

    private int GetExperienceForLevel(int level)
    {
        return (int)(1000 * Math.Pow(1.5, level - 1));
    }

    private (float baseHealth, float baseMana, float healthPerLevel, float manaPerLevel, 
            (int strength, int dexterity, int intelligence, int vitality, int wisdom) startingAttributes) 
        GetClassBaseStats(string characterClass)
    {
        return characterClass switch
        {
            "Barbarian" => (150f, 50f, 15f, 3f, (15, 10, 8, 12, 8)),
            "Paladin" => (140f, 80f, 12f, 6f, (12, 10, 10, 14, 10)),
            "Necromancer" => (100f, 150f, 8f, 12f, (8, 10, 14, 8, 12)),
            "Wizard" => (90f, 180f, 6f, 15f, (8, 10, 15, 6, 12)),
            "Rogue" => (110f, 100f, 10f, 8f, (10, 15, 10, 10, 10)),
            "Ranger" => (110f, 100f, 10f, 8f, (10, 14, 10, 10, 10)),
            "Monk" => (130f, 90f, 12f, 7f, (12, 14, 10, 12, 12)),
            "Bard" => (100f, 140f, 8f, 11f, (8, 12, 10, 10, 14)),
            "Druid" => (120f, 120f, 10f, 10f, (10, 12, 12, 12, 12)),
            "Shaman" => (110f, 130f, 9f, 10f, (8, 10, 12, 12, 14)),
            "Berserker" => (160f, 40f, 16f, 2f, (16, 10, 8, 14, 8)),
            "Templar" => (145f, 70f, 14f, 5f, (12, 10, 10, 15, 10)),
            "Warlock" => (95f, 160f, 7f, 14f, (8, 10, 14, 6, 12)),
            "Guardian" => (170f, 60f, 18f, 4f, (14, 10, 8, 16, 10)),
            _ => (100f, 100f, 10f, 10f, (10, 10, 10, 10, 10))
        };
    }

    private SubClassStats GetSubClassStats(string subClass)
    {
        return subClass.ToLower() switch
        {
            "berserker" => new SubClassStats { critical_chance = 5, physical_damage = 15, strength = 5, dexterity = 2 },
            "titan" => new SubClassStats { armor = 50, strength = 5, vitality = 5 },
            "templar" => new SubClassStats { wisdom = 4, vitality = 4 },
            "inquisitor" => new SubClassStats { critical_chance = 3, wisdom = 5, strength = 3 },
            "deathknight" => new SubClassStats { physical_damage = 10, strength = 4, intelligence = 3, vitality = 2 },
            "spiritmaster" => new SubClassStats { intelligence = 5, wisdom = 3 },
            "pyromancer" => new SubClassStats { critical_chance = 5, intelligence = 5 },
            "cryomancer" => new SubClassStats { intelligence = 4, wisdom = 3 },
            "assassin" => new SubClassStats { critical_chance = 8, evasion = 10, dexterity = 5 },
            "trickster" => new SubClassStats { evasion = 15, dexterity = 4, wisdom = 3 },
            "pathfinder" => new SubClassStats { dexterity = 4, wisdom = 3 },
            "sniper" => new SubClassStats { critical_chance = 5, dexterity = 5 },
            "shadow_monk" => new SubClassStats { critical_chance = 6, dexterity = 5 },
            "master_monk" => new SubClassStats { wisdom = 5 },
            "war_poet" => new SubClassStats { wisdom = 5 },
            "enchanter" => new SubClassStats { intelligence = 4, wisdom = 3 },
            "moonkin" => new SubClassStats { wisdom = 5 },
            "wildhunter" => new SubClassStats { lifesteal = 10, dexterity = 3, vitality = 4 },
            "totem_shaman" => new SubClassStats { wisdom = 5 },
            "blood_shaman" => new SubClassStats { lifesteal = 15, vitality = 5 },
            "marauder" => new SubClassStats { lifesteal = 15, strength = 5 },
            "ravager" => new SubClassStats { strength = 4, dexterity = 3 },
            "guardian_def" => new SubClassStats { vitality = 5 },
            "crusader" => new SubClassStats { strength = 3, vitality = 4 },
            "demonologist" => new SubClassStats { intelligence = 5 },
            "afflictor" => new SubClassStats { intelligence = 4, wisdom = 3 },
            "sentinel" => new SubClassStats { armor = 20, vitality = 5 },
            "warden" => new SubClassStats { armor = 25, vitality = 4, wisdom = 3 },
            _ => new SubClassStats()
        };
    }

    private class SubClassStats
    {
        public float critical_chance { get; set; } = 0;
        public float physical_damage { get; set; } = 0;
        public float armor { get; set; } = 0;
        public float evasion { get; set; } = 0;
        public float lifesteal { get; set; } = 0;
        public int strength { get; set; } = 0;
        public int dexterity { get; set; } = 0;
        public int intelligence { get; set; } = 0;
        public int vitality { get; set; } = 0;
        public int wisdom { get; set; } = 0;
    }

    private AscendancyStats GetAscendancyBonus(string ascendancy)
    {
        return ascendancy.ToLower() switch
        {
            "exalted" => new AscendancyStats { all_attributes = 10, damage = 15, health = 50, mana = 50 },
            "mythic" => new AscendancyStats { all_attributes = 15, damage = 10, health = 75, mana = 75 },
            "eternal" => new AscendancyStats { all_attributes = 25, damage = 25, health = 100, mana = 100 },
            _ => new AscendancyStats()
        };
    }

    private class AscendancyStats
    {
        public int all_attributes { get; set; } = 0;
        public int damage { get; set; } = 0;
        public int health { get; set; } = 0;
        public int mana { get; set; } = 0;
    }

    public List<(string subClassId, string name, string description, int unlockLevel, string unlockQuest)>
        GetAvailableSubClasses(string characterClass)
    {
        var subclasses = new List<(string, string, string, int, string)>();
        
        subclasses = characterClass.ToLower() switch
        {
            "barbarian" => new() { ("berserker", "Berserker", "Rage-filled warrior sacrificing defense for maximum offense.", 30, "Trial of Fury"), ("titan", "Titan", "Colossal juggernaut who crushes all opposition.", 30, "Trial of Stone") },
            "paladin" => new() { ("templar", "Templar", "Devoted protector with healing abilities.", 30, "Trial of Light"), ("inquisitor", "Inquisitor", "Righteous hunter of darkness with smiting holy magic.", 30, "Trial of Justice") },
            "necromancer" => new() { ("deathknight", "Death Knight", "Undead warrior combining melee prowess with dark magic.", 30, "Trial of Undeath"), ("spiritmaster", "Spirit Master", "Wielder of soul magic with devastating area effects.", 30, "Trial of Souls") },
            "wizard" => new() { ("pyromancer", "Pyromancer", "Master of fire magic with devastating burn effects.", 30, "Trial of Flames"), ("cryomancer", "Cryomancer", "Master of ice with crowd control capabilities.", 30, "Trial of Frost") },
            "rogue" => new() { ("assassin", "Assassin", "Deadly killer specializing in critical strikes and stealth.", 30, "Trial of Shadows"), ("trickster", "Trickster", "Master of deception with mirror image and trick abilities.", 30, "Trial of Illusion") },
            "ranger" => new() { ("pathfinder", "Pathfinder", "Wilderness expert with enhanced pet synergy.", 30, "Trial of the Wild"), ("sniper", "Sniper", "Precision marksman with devastating long-range attacks.", 30, "Trial of Precision") },
            "monk" => new() { ("shadow_monk", "Shadow Monk", "Assassin monk with chi-fueled deadly techniques.", 30, "Trial of Shadow"), ("master_monk", "Master Monk", "Enlightened monk with channeled chi for area devastation.", 30, "Trial of Enlightenment") },
            "bard" => new() { ("war_poet", "War Poet", "Bard of battle whose songs empower warriors.", 30, "Trial of Song"), ("enchanter", "Enchanter", "Mesmerizing performer with debuff and charm abilities.", 30, "Trial of Charms") },
            "druid" => new() { ("moonkin", "Moonkin", "Celestial form wielding stellar magic.", 30, "Trial of Stars"), ("wildhunter", "Wild Hunter", "Beast form warrior with feral instincts.", 30, "Trial of Beasts") },
            "shaman" => new() { ("totem_shaman", "Totem Shaman", "Master of elemental totems giving area buffs.", 30, "Trial of Totems"), ("blood_shaman", "Blood Shaman", "Sacrificial shaman exchanging health for power.", 30, "Trial of Blood") },
            "berserker" => new() { ("marauder", "Marauder", "Savage warrior leaving only destruction in wake.", 30, "Trial of Carnage"), ("ravager", "Ravager", "Relentless attacker with bleed-focused combat style.", 30, "Trial of Bloodshed") },
            "templar" => new() { ("guardian", "Guardian", "Stout defender protecting allies at all costs.", 30, "Trial of Shield"), ("crusader", "Crusader", "Holy warrior combining offense with sacred defense.", 30, "Trial of Faith") },
            "warlock" => new() { ("demonologist", "Demonologist", "Master of demonic summons with pet army.", 30, "Trial of Demons"), ("afflictor", "Afflictor", "Curse specialist with devastating DOT effects.", 30, "Trial of Curses") },
            "guardian" => new() { ("sentinel", "Sentinel", "Eternal guardian with indestructible shield wall.", 30, "Trial of Eternity"), ("warden", "Warden", "Protector of realms with area protection abilities.", 30, "Trial of Wards") },
            _ => new()
        };
        
        return subclasses;
    }

    public void SaveCharacters()
    {
    }

    public void LoadCharacters()
    {
    }
}