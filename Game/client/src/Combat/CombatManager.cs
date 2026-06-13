using System;
using System.Collections.Generic;
using System.Linq;

namespace FallenEmpire.Client.Combat
{
    public class CombatManager
    {
        private static CombatManager? _instance;
        public static CombatManager Instance => _instance ??= new CombatManager();

        private List<CombatLogEntry> _combatLog = new();
        private Dictionary<string, CooldownInfo> _cooldowns = new();
        private Random _random = new();
        
        private const int MaxCombatLogEntries = 50;

        private CombatManager() { }

        public void Initialize()
        {
            Console.WriteLine("[Combat] Manager initialized");
        }

        public void ApplyDamage(int damage, string targetName)
        {
            AddToCombatLog($"Dealt {damage} damage to {targetName}");
        }

        public void ApplyHealing(int healing, string targetName)
        {
            AddToCombatLog($"Healed {targetName} for {healing}");
        }

        public bool IsOnCooldown(string entityId, string skillId)
        {
            var key = $"{entityId}_{skillId}";
            return _cooldowns.TryGetValue(key, out var tracker) && tracker.RemainingTime > 0;
        }

        public void StartCooldown(string entityId, string skillId, float cooldownTime)
        {
            var key = $"{entityId}_{skillId}";
            _cooldowns[key] = new CooldownInfo
            {
                TotalTime = cooldownTime,
                RemainingTime = cooldownTime
            };
        }

        public float GetCooldownRemaining(string entityId, string skillId)
        {
            var key = $"{entityId}_{skillId}";
            if (_cooldowns.TryGetValue(key, out var tracker))
            {
                return tracker.RemainingTime;
            }
            return 0;
        }

        public void Update(float deltaTime)
        {
            foreach (var key in _cooldowns.Keys.ToList())
            {
                var tracker = _cooldowns[key];
                tracker.RemainingTime -= deltaTime;
                
                if (tracker.RemainingTime <= 0)
                {
                    _cooldowns.Remove(key);
                }
            }
        }

        public void AddToCombatLog(string message)
        {
            _combatLog.Add(new CombatLogEntry
            {
                Timestamp = DateTime.Now,
                Message = message
            });

            if (_combatLog.Count > MaxCombatLogEntries)
            {
                _combatLog.RemoveAt(0);
            }
        }

        public List<CombatLogEntry> GetCombatLog(int count = 10)
        {
            return _combatLog.TakeLast(count).ToList();
        }

        public void ClearCombatLog()
        {
            _combatLog.Clear();
        }
    }

    public class CooldownInfo
    {
        public float TotalTime { get; set; }
        public float RemainingTime { get; set; }
    }

    public class CombatLogEntry
    {
        public DateTime Timestamp { get; set; }
        public string Message { get; set; } = "";
    }
}