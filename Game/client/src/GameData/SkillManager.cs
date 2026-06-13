using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Entities = FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class SkillManager
    {
        private static SkillManager? _instance;
        public static SkillManager Instance => _instance ??= new SkillManager();

        private Dictionary<string, GameSkillDefinition> _activeSkills = new();
        private Dictionary<string, GameSkillDefinition> _passiveSkills = new();
        private Dictionary<string, GameSkillDefinition> _ultimateSkills = new();
        private Dictionary<string, GameSkillDefinition> _stanceSkills = new();
        
        private float _globalCooldown;
        private const float GlobalCooldownTime = 0.5f;

        private SkillManager() { }

        public void Initialize()
        {
            LoadSkills();
            Console.WriteLine($"[SkillManager] Loaded {_activeSkills.Count} active, {_passiveSkills.Count} passive skills");
        }

        private void LoadSkills()
        {
            _activeSkills["fireball"] = new GameSkillDefinition
            {
                Id = "fireball",
                Name = "Fireball",
                Description = "Hurls a ball of fire that explodes on impact",
                DamageType = "Fire",
                BaseDamage = 50,
                ManaCost = 15,
                Cooldown = 2f,
                Range = 30f,
                Radius = 5f,
                CastTime = 0.5f,
                RequiredLevel = 1
            };

            _activeSkills["ice_bolt"] = new GameSkillDefinition
            {
                Id = "ice_bolt",
                Name = "Ice Bolt",
                Description = "Launches a bolt of ice that chills enemies",
                DamageType = "Cold",
                BaseDamage = 40,
                ManaCost = 10,
                Cooldown = 1.5f,
                Range = 25f,
                Radius = 2f,
                CastTime = 0.3f,
                RequiredLevel = 1,
                Effects = new List<string> { "chill" }
            };

            _activeSkills["lightning_strike"] = new GameSkillDefinition
            {
                Id = "lightning_strike",
                Name = "Lightning Strike",
                Description = "Calls down lightning from the sky",
                DamageType = "Lightning",
                BaseDamage = 80,
                ManaCost = 25,
                Cooldown = 5f,
                Range = 40f,
                Radius = 8f,
                CastTime = 1f,
                RequiredLevel = 5
            };

            _activeSkills["whirlwind"] = new GameSkillDefinition
            {
                Id = "whirlwind",
                Name = "Whirlwind",
                Description = "Spin attack that damages all nearby enemies",
                DamageType = "Physical",
                BaseDamage = 30,
                ManaCost = 20,
                Cooldown = 8f,
                Range = 5f,
                Radius = 8f,
                CastTime = 0f,
                Duration = 2f,
                RequiredLevel = 3,
                IsChanneled = true
            };

            _activeSkills["heal"] = new GameSkillDefinition
            {
                Id = "heal",
                Name = "Healing Light",
                Description = "Restores health to self or ally",
                DamageType = "Holy",
                BaseDamage = -60,
                ManaCost = 30,
                Cooldown = 15f,
                Range = 20f,
                Radius = 0f,
                CastTime = 1f,
                RequiredLevel = 2
            };

            _activeSkills["charge"] = new GameSkillDefinition
            {
                Id = "charge",
                Name = "Charge",
                Description = "Rush toward an enemy",
                DamageType = "Physical",
                BaseDamage = 20,
                ManaCost = 10,
                Cooldown = 6f,
                Range = 15f,
                Radius = 0f,
                CastTime = 0f,
                RequiredLevel = 2
            };

            _passiveSkills["increased_strength"] = new GameSkillDefinition
            {
                Id = "increased_strength",
                Name = "Increased Strength",
                Description = "+10% Strength",
                IsPassive = true,
                Stats = new Dictionary<string, float> { { "strength_percent", 10 } }
            };

            _passiveSkills["keen_senses"] = new GameSkillDefinition
            {
                Id = "keen_senses",
                Name = "Keen Senses",
                Description = "+5% Critical Chance",
                IsPassive = true,
                Stats = new Dictionary<string, float> { { "crit_chance", 5 } }
            };

            _ultimateSkills["meteor_storm"] = new GameSkillDefinition
            {
                Id = "meteor_storm",
                Name = "Meteor Storm",
                Description = "Calls down a rain of meteors",
                DamageType = "Fire",
                BaseDamage = 500,
                ManaCost = 100,
                Cooldown = 60f,
                Range = 50f,
                Radius = 20f,
                CastTime = 3f,
                RequiredLevel = 20
            };

            _ultimateSkills["chain_lightning"] = new GameSkillDefinition
            {
                Id = "chain_lightning",
                Name = "Chain Lightning",
                Description = "Lightning that chains between enemies",
                DamageType = "Lightning",
                BaseDamage = 200,
                ManaCost = 75,
                Cooldown = 30f,
                Range = 30f,
                Radius = 5f,
                CastTime = 1.5f,
                RequiredLevel = 15,
                ChainCount = 5
            };

            _stanceSkills["berserker_stance"] = new GameSkillDefinition
            {
                Id = "berserker_stance",
                Name = "Berserker Stance",
                Description = "+50% damage, -20% defense",
                IsStance = true,
                Duration = 10f,
                Cooldown = 30f
            };

            _stanceSkills["defensive_stance"] = new GameSkillDefinition
            {
                Id = "defensive_stance",
                Name = "Defensive Stance",
                Description = "+50% defense, -20% damage",
                IsStance = true,
                Duration = 10f,
                Cooldown = 30f
            };
        }

        public GameData.GameSkillDefinition? GetSkill(string skillId) => 
            _activeSkills.TryGetValue(skillId, out var active) ? active :
            _passiveSkills.TryGetValue(skillId, out var passive) ? passive :
            _ultimateSkills.TryGetValue(skillId, out var ultimate) ? ultimate :
            _stanceSkills.TryGetValue(skillId, out var stance) ? stance : null;

        public bool CanUseSkill(string skillId, Entities.PlayerData player, float currentCooldown)
        {
            var skill = GetSkill(skillId);
            if (skill == null) return false;
            
            if (player.Level < skill.RequiredLevel) return false;
            if (player.Mana < skill.ManaCost) return false;
            if (currentCooldown > 0) return false;
            if (_globalCooldown > 0) return false;
            
            return true;
        }

        public SkillResult UseSkill(string skillId, Entities.PlayerData caster, Vector2 targetPosition, Entities.Entity? target)
        {
            var skill = GetSkill(skillId);
            if (skill == null) return new SkillResult { Success = false, Message = "Skill not found" };

            if (!CanUseSkill(skillId, caster, 0))
            {
                return new SkillResult { Success = false, Message = "Cannot use skill" };
            }

            caster.Mana -= skill.ManaCost;
            _globalCooldown = GlobalCooldownTime;

            var damage = CalculateSkillDamage(skill, caster);
            
            return new SkillResult
            {
                Success = true,
                Damage = damage,
                DamageType = skill.DamageType,
                Radius = skill.Radius,
                TargetPosition = targetPosition,
                Effects = skill.Effects,
                Message = $"Used {skill.Name}"
            };
        }

        private float CalculateSkillDamage(GameSkillDefinition skill, Entities.PlayerData caster)
        {
            var damage = skill.BaseDamage;
            
            if (skill.DamageType == "Fire" || skill.DamageType == "Lightning" || skill.DamageType == "Cold")
            {
                damage *= (1 + caster.Stats.Intelligence * 0.05f);
            }
            else
            {
                damage *= (1 + caster.Stats.Strength * 0.05f);
            }
            
            return damage;
        }

        public void Update(float deltaTime)
        {
            if (_globalCooldown > 0)
            {
                _globalCooldown -= deltaTime;
            }
        }

        public float GetGlobalCooldown() => _globalCooldown;

        public List<GameSkillDefinition> GetSkillsForClass(string characterClass)
        {
            var skills = new List<GameSkillDefinition>();
            
            foreach (var skill in _activeSkills.Values)
            {
                skills.Add(skill);
            }
            
            return skills;
        }
    }

    public class GameSkillDefinition
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public string DamageType { get; set; } = "Physical";
        public float BaseDamage { get; set; }
        public int ManaCost { get; set; }
        public float Cooldown { get; set; }
        public float Range { get; set; }
        public float Radius { get; set; }
        public float CastTime { get; set; }
        public float Duration { get; set; }
        public int RequiredLevel { get; set; }
        public bool IsPassive { get; set; }
        public bool IsChanneled { get; set; }
        public bool IsStance { get; set; }
        public int ChainCount { get; set; }
        public List<string>? Effects { get; set; }
        public Dictionary<string, float>? Stats { get; set; }
    }

    public class SkillResult
    {
        public bool Success { get; set; }
        public float Damage { get; set; }
        public string DamageType { get; set; } = "";
        public float Radius { get; set; }
        public Vector2 TargetPosition { get; set; }
        public List<string>? Effects { get; set; }
        public string Message { get; set; } = "";
    }
}