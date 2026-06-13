using System;
using System.Collections.Generic;
using FallenEmpire.Client.UI.Screens;
using Quest = FallenEmpire.Client.UI.Screens.Quest;

namespace FallenEmpire.Client.Systems
{
    public class QuestManager
    {
        private static QuestManager? _instance;
        public static QuestManager Instance => _instance ??= new QuestManager();

        private List<Quest> _activeQuests = new();
        private List<Quest> _completedQuests = new();
        private Dictionary<string, Quest> _questDatabase = new();

        public IReadOnlyList<Quest> ActiveQuests => _activeQuests;
        public IReadOnlyList<Quest> CompletedQuests => _completedQuests;

        public void Initialize()
        {
            LoadQuestDatabase();
        }

        private void LoadQuestDatabase()
        {
            _questDatabase["tutorial_kill_rats"] = new Quest
            {
                Id = "tutorial_kill_rats",
                Title = "Rat Problem",
                Description = "The village is infested with rats. Clear them out.",
                ObjectiveDescription = "Kill Cave Rats",
                Type = QuestType.Kill,
                TargetId = "cave_rat",
                RequiredCount = 10,
                ExperienceReward = 100,
                GoldReward = 50
            };

            _questDatabase["collect_herbs"] = new Quest
            {
                Id = "collect_herbs",
                Title = "Gathering Herbs",
                Description = "The alchemist needs herbs for his potions.",
                ObjectiveDescription = "Collect Moonleaf",
                Type = QuestType.Collect,
                TargetId = "moonleaf",
                RequiredCount = 5,
                ExperienceReward = 150,
                GoldReward = 75
            };

            _questDatabase["boss_slime_king"] = new Quest
            {
                Id = "boss_slime_king",
                Title = "The Slime King",
                Description = "A giant slime has appeared in the cellar. Defeat it!",
                ObjectiveDescription = "Defeat the Slime King",
                Type = QuestType.Kill,
                TargetId = "slime_king",
                RequiredCount = 1,
                ExperienceReward = 500,
                GoldReward = 200
            };
        }

        public bool AcceptQuest(string questId)
        {
            if (!_questDatabase.TryGetValue(questId, out var quest))
                return false;

            if (_activeQuests.Exists(q => q.Id == questId))
                return false;

            _activeQuests.Add(new Quest
            {
                Id = quest.Id,
                Title = quest.Title,
                Description = quest.Description,
                ObjectiveDescription = quest.ObjectiveDescription,
                Type = quest.Type,
                TargetId = quest.TargetId,
                RequiredCount = quest.RequiredCount,
                ExperienceReward = quest.ExperienceReward,
                GoldReward = quest.GoldReward
            });

            return true;
        }

        public void UpdateQuestProgress(string targetId, int amount = 1)
        {
            foreach (var quest in _activeQuests)
            {
                if (quest.TargetId == targetId && !quest.IsCompleted)
                {
                    quest.CurrentCount += amount;
                    
                    if (quest.IsCompleted)
                    {
                        CompleteQuest(quest);
                    }
                }
            }
        }

        public void CompleteQuest(Quest quest)
        {
            _activeQuests.Remove(quest);
            _completedQuests.Add(quest);
        }

        public bool HasQuest(string questId)
        {
            return _activeQuests.Exists(q => q.Id == questId) || _completedQuests.Exists(q => q.Id == questId);
        }

        public List<Quest> GetAvailableQuests(string zoneId)
        {
            var available = new List<Quest>();
            
            foreach (var quest in _questDatabase.Values)
            {
                if (!_activeQuests.Exists(q => q.Id == quest.Id) && !_completedQuests.Exists(q => q.Id == quest.Id))
                {
                    available.Add(quest);
                }
            }
            
            return available;
        }
    }
}
