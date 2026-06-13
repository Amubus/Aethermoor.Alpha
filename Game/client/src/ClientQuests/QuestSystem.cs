using System;
using System.Collections.Generic;
using System.Linq;
using GameData = FallenEmpire.Client.GameData;

namespace FallenEmpire.Client.Quests
{
    public class QuestObjective
    {
        public string Id { get; set; } = "";
        public string Description { get; set; } = "";
        public ObjectiveType Type { get; set; }
        public string TargetId { get; set; } = "";
        public int TargetCount { get; set; }
        public int CurrentProgress { get; set; }
        public bool IsComplete => CurrentProgress >= TargetCount;
    }

    public enum ObjectiveType
    {
        Kill,
        Collect,
        Talk,
        Explore,
        Escort,
        Defend,
        Craft
    }

    public class QuestDefinition
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public int LevelRequirement { get; set; }
        public string ZoneId { get; set; } = "";
        public List<QuestObjective> Objectives { get; set; } = new();
        public List<QuestReward> Rewards { get; set; } = new();
        public int ExperienceReward { get; set; }
        public int GoldReward { get; set; }
        public List<string> ItemRewards { get; set; } = new();
    }

    public class QuestReward
    {
        public string Type { get; set; } = "";
        public string ItemId { get; set; } = "";
        public int Quantity { get; set; }
        public string Stat { get; set; } = "";
        public int Amount { get; set; }
    }

    public class ActiveQuest
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public int CurrentProgress { get; set; }
        public int TargetCount { get; set; }
        public bool IsCompleted { get; set; }
        public List<QuestObjective> Objectives { get; set; } = new();
        public DateTime AcceptedAt { get; set; } = DateTime.Now;
    }

    public class QuestSystem
    {
        private static QuestSystem? _instance;
        public static QuestSystem Instance => _instance ??= new QuestSystem();

        private Dictionary<string, QuestDefinition> _questDefinitions = new();
        private List<ActiveQuest> _activeQuests = new();
        private List<ActiveQuest> _completedQuests = new();

        public IReadOnlyList<ActiveQuest> ActiveQuests => _activeQuests;
        public IReadOnlyList<ActiveQuest> CompletedQuests => _completedQuests;

        public event Action<ActiveQuest>? QuestAccepted;
        public event Action<ActiveQuest>? QuestCompleted;
        public event Action<string, int>? ObjectiveProgressUpdated;

        private QuestSystem()
        {
            LoadQuestDefinitions();
        }

        private void LoadQuestDefinitions()
        {
            _questDefinitions["killing_blow"] = new QuestDefinition
            {
                Id = "killing_blow",
                Name = "Killing Blow",
                Description = "Defeat enemies in the Verdant Grove to prove your worth.",
                LevelRequirement = 1,
                ZoneId = "verdant_grove",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "kill_rats",
                        Description = "Kill Cave Rats",
                        Type = ObjectiveType.Kill,
                        TargetId = "cave_rat",
                        TargetCount = 5
                    }
                },
                ExperienceReward = 100,
                GoldReward = 50
            };

            _questDefinitions["gather_essence"] = new QuestDefinition
            {
                Id = "gather_essence",
                Name = "Gather Essence",
                Description = "Collect magical essence from defeated enemies.",
                LevelRequirement = 2,
                ZoneId = "verdant_grove",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "collect_essence",
                        Description = "Collect Essence",
                        Type = ObjectiveType.Collect,
                        TargetId = "essence",
                        TargetCount = 10
                    }
                },
                ExperienceReward = 150,
                GoldReward = 75
            };

            _questDefinitions["zone_explorer"] = new QuestDefinition
            {
                Id = "zone_explorer",
                Name = "Zone Explorer",
                Description = "Explore the Verdant Grove and discover its secrets.",
                LevelRequirement = 1,
                ZoneId = "verdant_grove",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "explore_grove",
                        Description = "Explore the zone",
                        Type = ObjectiveType.Explore,
                        TargetCount = 1
                    }
                },
                ExperienceReward = 200,
                GoldReward = 100
            };

            _questDefinitions["first_steps"] = new QuestDefinition
            {
                Id = "first_steps",
                Name = "First Steps",
                Description = "Speak with Elder Thornveil to begin your journey.",
                LevelRequirement = 1,
                ZoneId = "verdant_grove",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "talk_elder",
                        Description = "Talk to Elder Thornveil",
                        Type = ObjectiveType.Talk,
                        TargetId = "quests_mythara",
                        TargetCount = 1
                    }
                },
                ExperienceReward = 50,
                GoldReward = 25
            };

            _questDefinitions["troll_hunter"] = new QuestDefinition
            {
                Id = "troll_hunter",
                Name = "Troll Hunter",
                Description = "Defeat Forest Trolls threatening the grove.",
                LevelRequirement = 5,
                ZoneId = "sunlit_plains",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "kill_trolls",
                        Description = "Kill Forest Trolls",
                        Type = ObjectiveType.Kill,
                        TargetId = "forest_troll",
                        TargetCount = 3
                    }
                },
                ExperienceReward = 500,
                GoldReward = 200,
                ItemRewards = new List<string> { "troll_slayer_medallion" }
            };

            _questDefinitions["spider_slayer"] = new QuestDefinition
            {
                Id = "spider_slayer",
                Name = "Spider Slayer",
                Description = "Clear the spider infestation in the Mystic Thicket.",
                LevelRequirement = 4,
                ZoneId = "mystic_thicket",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "kill_spiders",
                        Description = "Kill Venom Spiders",
                        Type = ObjectiveType.Kill,
                        TargetId = "venom_spider",
                        TargetCount = 8
                    }
                },
                ExperienceReward = 350,
                GoldReward = 150
            };

            _questDefinitions["skeleton_crew"] = new QuestDefinition
            {
                Id = "skeleton_crew",
                Name = "Skeleton Crew",
                Description = "Defeat the undead rising in the Ancient Ruins.",
                LevelRequirement = 8,
                ZoneId = "ancient_ruins",
                Objectives = new List<QuestObjective>
                {
                    new QuestObjective
                    {
                        Id = "kill_skeletons",
                        Description = "Kill Bone Skeletons",
                        Type = ObjectiveType.Kill,
                        TargetId = "bone_skeleton",
                        TargetCount = 10
                    },
                    new QuestObjective
                    {
                        Id = "kill_lich",
                        Description = "Defeat the Lich",
                        Type = ObjectiveType.Kill,
                        TargetId = "lich",
                        TargetCount = 1
                    }
                },
                ExperienceReward = 1000,
                GoldReward = 500,
                ItemRewards = new List<string> { "bone_key" }
            };
        }

        public void AcceptQuest(string questId)
        {
            if (_questDefinitions.TryGetValue(questId, out var questDef))
            {
                if (_activeQuests.Any(q => q.Id == questId)) return;
                if (_completedQuests.Any(q => q.Id == questId)) return;

                var activeQuest = new ActiveQuest
                {
                    Id = questDef.Id,
                    Name = questDef.Name,
                    Description = questDef.Description,
                    Objectives = questDef.Objectives.Select(o => new QuestObjective
                    {
                        Id = o.Id,
                        Description = o.Description,
                        Type = o.Type,
                        TargetId = o.TargetId,
                        TargetCount = o.TargetCount,
                        CurrentProgress = 0
                    }).ToList()
                };

                activeQuest.CurrentProgress = 0;
                activeQuest.TargetCount = activeQuest.Objectives.Sum(o => o.TargetCount);

                _activeQuests.Add(activeQuest);
                QuestAccepted?.Invoke(activeQuest);
                Console.WriteLine($"[Quest] Accepted: {questDef.Name}");
            }
        }

        public void AbandonQuest(string questId)
        {
            var quest = _activeQuests.FirstOrDefault(q => q.Id == questId);
            if (quest != null)
            {
                _activeQuests.Remove(quest);
                Console.WriteLine($"[Quest] Abandoned: {quest.Name}");
            }
        }

        public void OnEnemyKilled(string enemyId)
        {
            foreach (var quest in _activeQuests)
            {
                foreach (var objective in quest.Objectives)
                {
                    if (objective.Type == ObjectiveType.Kill && objective.TargetId == enemyId && !objective.IsComplete)
                    {
                        objective.CurrentProgress++;
                        quest.CurrentProgress = quest.Objectives.Sum(o => o.CurrentProgress);
                        ObjectiveProgressUpdated?.Invoke(objective.Id, objective.CurrentProgress);
                        CheckQuestCompletion(quest);
                    }
                }
            }
        }

        public void OnItemCollected(string itemId)
        {
            foreach (var quest in _activeQuests)
            {
                foreach (var objective in quest.Objectives)
                {
                    if (objective.Type == ObjectiveType.Collect && objective.TargetId == itemId && !objective.IsComplete)
                    {
                        objective.CurrentProgress++;
                        quest.CurrentProgress = quest.Objectives.Sum(o => o.CurrentProgress);
                        ObjectiveProgressUpdated?.Invoke(objective.Id, objective.CurrentProgress);
                        CheckQuestCompletion(quest);
                    }
                }
            }
        }

        public void OnNPCInteraction(string npcId)
        {
            foreach (var quest in _activeQuests)
            {
                foreach (var objective in quest.Objectives)
                {
                    if (objective.Type == ObjectiveType.Talk && objective.TargetId == npcId && !objective.IsComplete)
                    {
                        objective.CurrentProgress++;
                        quest.CurrentProgress = quest.Objectives.Sum(o => o.CurrentProgress);
                        ObjectiveProgressUpdated?.Invoke(objective.Id, objective.CurrentProgress);
                        CheckQuestCompletion(quest);
                    }
                }
            }
        }

        public void OnZoneExplored(string zoneId)
        {
            foreach (var quest in _activeQuests)
            {
                foreach (var objective in quest.Objectives)
                {
                    if (objective.Type == ObjectiveType.Explore && objective.TargetId == zoneId && !objective.IsComplete)
                    {
                        objective.CurrentProgress++;
                        quest.CurrentProgress = quest.Objectives.Sum(o => o.CurrentProgress);
                        ObjectiveProgressUpdated?.Invoke(objective.Id, objective.CurrentProgress);
                        CheckQuestCompletion(quest);
                    }
                }
            }
        }

        private void CheckQuestCompletion(ActiveQuest quest)
        {
            if (quest.Objectives.All(o => o.IsComplete))
            {
                CompleteQuest(quest);
            }
        }

        public void CompleteQuest(ActiveQuest quest)
        {
            if (_questDefinitions.TryGetValue(quest.Id, out var questDef))
            {
                quest.IsCompleted = true;
                _activeQuests.Remove(quest);
                _completedQuests.Add(quest);

                var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
                if (player != null)
                {
                    player.Experience += questDef.ExperienceReward;
                    player.Inventory.Gold += questDef.GoldReward;

                    foreach (var itemReward in questDef.ItemRewards)
                    {
                        var item = GameData.ItemManager.Instance.CreateItem(itemReward);
                        if (item != null)
                        {
                            player.Inventory.AddItem(item);
                        }
                    }

                    Console.WriteLine($"[Quest] Completed: {quest.Name}! Reward: {questDef.ExperienceReward} XP, {questDef.GoldReward} Gold");
                }

                QuestCompleted?.Invoke(quest);
            }
        }

        public List<string> GetQuestRewards(ActiveQuest quest)
        {
            var rewards = new List<string>();
            if (_questDefinitions.TryGetValue(quest.Id, out var questDef))
            {
                rewards.Add($"{questDef.ExperienceReward} XP");
                rewards.Add($"{questDef.GoldReward} Gold");
                rewards.AddRange(questDef.ItemRewards);
            }
            return rewards;
        }

        public QuestDefinition? GetQuestDefinition(string questId)
        {
            return _questDefinitions.TryGetValue(questId, out var def) ? def : null;
        }
    }
}