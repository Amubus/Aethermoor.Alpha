using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Linq;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class SaveManager
    {
        private static SaveManager? _instance;
        public static SaveManager Instance => _instance ??= new SaveManager();

        private readonly string _saveDirectory;
        private const string SaveFileExtension = ".fesave";

        private SaveManager() 
        {
            _saveDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "FallenEmpire", "Saves");
            Directory.CreateDirectory(_saveDirectory);
        }

        public bool SaveCharacter(PlayerData character)
        {
            try
            {
                var saveData = new CharacterSaveData
                {
                    CharacterId = character.Id,
                    CharacterName = character.Name,
                    CharacterClass = character.CharacterClass,
                    Level = character.Level,
                    Experience = character.Experience,
                    Health = character.Health,
                    MaxHealth = character.MaxHealth,
                    Mana = character.Mana,
                    MaxMana = character.MaxMana,
                    Position = character.Position,
                    CurrentZone = character.CurrentZone,
                    Gold = character.Inventory.Gold,
                    Equipment = character.Equipment,
                    InventoryItems = character.Inventory.Items,
                    Quests = GetCompletedQuestIds(),
                    LastSaved = DateTime.Now
                };

                var fileName = $"{character.Name}_{character.Id}{SaveFileExtension}";
                var filePath = Path.Combine(_saveDirectory, fileName);

                var json = JsonSerializer.Serialize(saveData, new JsonSerializerOptions { WriteIndented = true });
                File.WriteAllText(filePath, json);

                Console.WriteLine($"[Save] Character {character.Name} saved to {filePath}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Save] Error saving character: {ex.Message}");
                return false;
            }
        }

        public PlayerData? LoadCharacter(string filePath)
        {
            try
            {
                if (!File.Exists(filePath)) return null;

                var json = File.ReadAllText(filePath);
                var saveData = JsonSerializer.Deserialize<CharacterSaveData>(json);

                if (saveData == null) return null;

                var character = new PlayerData
                {
                    Id = saveData.CharacterId,
                    Name = saveData.CharacterName,
                    CharacterClass = saveData.CharacterClass,
                    Level = saveData.Level,
                    Experience = saveData.Experience,
                    Health = saveData.Health,
                    MaxHealth = saveData.MaxHealth,
                    Mana = saveData.Mana,
                    MaxMana = saveData.MaxMana,
                    Position = saveData.Position,
                    CurrentZone = saveData.CurrentZone
                };

                character.Inventory.Gold = saveData.Gold;
                character.Inventory.Items = saveData.InventoryItems ?? new List<Item>();
                character.Equipment = saveData.Equipment ?? new PlayerEquipment();

                if (saveData.Quests != null)
                {
                    foreach (var questId in saveData.Quests)
                    {
                        var quest = QuestManager.Instance.GetQuest(questId);
                        if (quest != null)
                        {
                            quest.IsCompleted = true;
                        }
                    }
                }

                Console.WriteLine($"[Save] Character {character.Name} loaded from {filePath}");
                return character;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Save] Error loading character: {ex.Message}");
                return null;
            }
        }

        public List<string> GetSavedCharacters()
        {
            var characters = new List<string>();

            if (Directory.Exists(_saveDirectory))
            {
                foreach (var file in Directory.GetFiles(_saveDirectory, $"*{SaveFileExtension}"))
                {
                    characters.Add(file);
                }
            }

            return characters;
        }

        public bool DeleteCharacter(string filePath)
        {
            try
            {
                if (File.Exists(filePath))
                {
                    File.Delete(filePath);
                    Console.WriteLine($"[Save] Character deleted: {filePath}");
                    return true;
                }
                return false;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Save] Error deleting character: {ex.Message}");
                return false;
            }
        }

        private List<string> GetCompletedQuestIds()
        {
            var ids = new List<string>();
            foreach (var quest in QuestManager.Instance.CompletedQuests)
            {
                ids.Add(quest.Id);
            }
            return ids;
        }
    }

    public class CharacterSaveData
    {
        public string CharacterId { get; set; } = "";
        public string CharacterName { get; set; } = "";
        public string CharacterClass { get; set; } = "";
        public int Level { get; set; }
        public int Experience { get; set; }
        public float Health { get; set; }
        public float MaxHealth { get; set; }
        public float Mana { get; set; }
        public float MaxMana { get; set; }
        public Microsoft.Xna.Framework.Vector2 Position { get; set; }
        public string CurrentZone { get; set; } = "";
        public int Gold { get; set; }
        public PlayerEquipment? Equipment { get; set; }
        public List<Item>? InventoryItems { get; set; }
        public List<string>? Quests { get; set; }
        public DateTime LastSaved { get; set; }
    }
}