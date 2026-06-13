using System;
using System.Collections.Generic;
using System.Linq;

namespace FallenEmpire.Client.GameData
{
    public class QuestManager
    {
        private static QuestManager? _instance;
        public static QuestManager Instance => _instance ??= new QuestManager();

        private Dictionary<string, Quest> _quests = new();
        private List<Quest> _activeQuests = new();
        private List<Quest> _completedQuests = new();

        public IReadOnlyList<Quest> ActiveQuests => _activeQuests;
        public IReadOnlyList<Quest> CompletedQuests => _completedQuests;

        private QuestManager() { }

        public void Initialize()
        {
            LoadQuests();
            Console.WriteLine($"[QuestManager] Loaded {_quests.Count} quests");
        }

        private void LoadQuests()
        {
            _quests["killing_blow"] = new Quest
            {
                Id = "killing_blow",
                Name = "First Blood",
                Description = "Kill 10 enemies in the Verdant Grove",
                Type = QuestType.Kill,
                TargetId = "any",
                TargetCount = 10,
                RewardGold = 100,
                RewardExperience = 500
            };

            _quests["gather_essence"] = new Quest
            {
                Id = "gather_essence",
                Name = "Essence Collector",
                Description = "Collect 5 Aether Essence from fallen enemies",
                Type = QuestType.Gather,
                TargetId = "aether_essence",
                TargetCount = 5,
                RewardGold = 150,
                RewardExperience = 750,
                RewardItemId = "health_potion"
            };

            _quests["zone_explorer"] = new Quest
            {
                Id = "zone_explorer",
                Name = "Zone Explorer",
                Description = "Visit all 3 starting zones",
                Type = QuestType.Explore,
                TargetId = "",
                TargetCount = 3,
                RewardGold = 200,
                RewardExperience = 1000
            };
        }

        public Quest? GetQuest(string questId) => _quests.TryGetValue(questId, out var quest) ? quest : null;

        public void AcceptQuest(string questId)
        {
            var quest = GetQuest(questId);
            if (quest != null && !_activeQuests.Contains(quest) && !_completedQuests.Contains(quest))
            {
                _activeQuests.Add(quest);
                quest.CurrentProgress = 0;
                Console.WriteLine($"[Quest] Accepted: {quest.Name}");
            }
        }

        public void AbandonQuest(string questId)
        {
            var quest = GetQuest(questId);
            if (quest != null && _activeQuests.Contains(quest))
            {
                _activeQuests.Remove(quest);
                quest.CurrentProgress = 0;
                Console.WriteLine($"[Quest] Abandoned: {quest.Name}");
            }
        }

        public void UpdateQuestProgress(string targetId, int count = 1)
        {
            foreach (var quest in _activeQuests.ToList())
            {
                if (quest.Type == QuestType.Kill && (quest.TargetId == "any" || quest.TargetId == targetId))
                {
                    quest.CurrentProgress += count;
                    CheckQuestCompletion(quest);
                }
                else if (quest.Type == QuestType.Gather && quest.TargetId == targetId)
                {
                    quest.CurrentProgress += count;
                    CheckQuestCompletion(quest);
                }
            }
        }

        public void UpdateExploreProgress(string zoneId)
        {
            foreach (var quest in _activeQuests.ToList())
            {
                if (quest.Type == QuestType.Explore)
                {
                    if (!quest.VisitedZones.Contains(zoneId))
                    {
                        quest.VisitedZones.Add(zoneId);
                        quest.CurrentProgress = quest.VisitedZones.Count;
                        CheckQuestCompletion(quest);
                    }
                }
            }
        }

        private void CheckQuestCompletion(Quest quest)
        {
            if (quest.CurrentProgress >= quest.TargetCount && !quest.IsCompleted)
            {
                quest.IsCompleted = true;
                _activeQuests.Remove(quest);
                _completedQuests.Add(quest);
                Console.WriteLine($"[Quest] Completed: {quest.Name}");
            }
        }

        public List<string> GetQuestRewards(Quest quest)
        {
            var rewards = new List<string>();
            if (quest.RewardGold > 0) rewards.Add($"{quest.RewardGold} Gold");
            if (quest.RewardExperience > 0) rewards.Add($"{quest.RewardExperience} XP");
            if (!string.IsNullOrEmpty(quest.RewardItemId)) rewards.Add($"Item: {quest.RewardItemId}");
            return rewards;
        }
    }

    public class Quest
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public QuestType Type { get; set; }
        public string TargetId { get; set; } = "";
        public int TargetCount { get; set; }
        public int CurrentProgress { get; set; }
        public bool IsCompleted { get; set; }
        public int RewardGold { get; set; }
        public int RewardExperience { get; set; }
        public string? RewardItemId { get; set; }
        public List<string> VisitedZones { get; set; } = new();
    }

    public enum QuestType
    {
        Kill,
        Gather,
        Explore,
        Escort,
        Boss
    }
}