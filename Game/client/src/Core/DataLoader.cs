using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;

namespace FallenEmpire.Client;

public class DataLoader
{
    private static DataLoader? _instance;
    public static DataLoader Instance => _instance ??= new DataLoader();

    private Dictionary<string, object> _cache = new();
    private readonly string _dataPath;

    public DataLoader()
    {
        _dataPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Data");
    }

    public T? LoadData<T>(string filename) where T : class
    {
        string key = typeof(T).Name + "_" + filename;
        
        if (_cache.TryGetValue(key, out var cached))
        {
            return cached as T;
        }

        string filePath = Path.Combine(_dataPath, filename);
        
        if (!File.Exists(filePath))
        {
            Console.WriteLine($"Data file not found: {filePath}");
            return null;
        }

        try
        {
            string json = File.ReadAllText(filePath);
            var data = JsonSerializer.Deserialize<T>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
            
            if (data != null)
            {
                _cache[key] = data;
            }
            
            return data;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error loading {filename}: {ex.Message}");
            return null;
        }
    }

    public async Task<T?> LoadDataAsync<T>(string filename) where T : class
    {
        return await Task.Run(() => LoadData<T>(filename));
    }

    public void ClearCache()
    {
        _cache.Clear();
    }

    public void ReloadData<T>(string filename) where T : class
    {
        string key = typeof(T).Name + "_" + filename;
        _cache.Remove(key);
        LoadData<T>(filename);
    }

    public List<T> LoadCollection<T>(string filename) where T : class
    {
        var data = LoadData<CollectionWrapper<T>>(filename);
        return data?.Items ?? new List<T>();
    }
}

public class CollectionWrapper<T>
{
    public List<T> Items { get; set; } = new();
}

public class ClassData
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string PrimaryAttribute { get; set; } = "";
    public List<string> SecondaryOptions { get; set; } = new();
    public Dictionary<string, int> BaseStats { get; set; } = new();
    public List<string> Ascendancies { get; set; } = new();
    public string Description { get; set; } = "";
}

public class BiomeData
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Theme { get; set; } = "";
    public string Description { get; set; } = "";
    public LevelRange LevelRange { get; set; } = new();
    public ElderGodData? ElderGod { get; set; }
    public List<MinorDeityData> MinorDeities { get; set; } = new();
    public List<string> EnemyTypes { get; set; } = new();
    public float SpawnRate { get; set; }
    public float LootQuality { get; set; }
    public float ExperienceMultiplier { get; set; }
}

public class LevelRange
{
    public int Min { get; set; }
    public int Max { get; set; }
}

public class ElderGodData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
}

public class MinorDeityData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
}

public class ItemData
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Type { get; set; } = "";
    public string Slot { get; set; } = "";
    public string WeaponType { get; set; } = "";
    public DamageData? Damage { get; set; }
    public int Level { get; set; }
    public string Quality { get; set; } = "";
    public int Sockets { get; set; }
    public Dictionary<string, float>? Stats { get; set; }
    public string Description { get; set; } = "";
    public int Cost { get; set; }
    public int Defense { get; set; }
    public int Block { get; set; }
    public float Range { get; set; }
    public int SpellDamage { get; set; }
}

public class DamageData
{
    public int Min { get; set; }
    public int Max { get; set; }
    public required string Type { get; set; }
}

public class SkillData
{
    public int ClassId { get; set; }
    public required string ClassName { get; set; }
    public List<SkillDefinition> ActiveSkills { get; set; } = new();
    public List<PassiveDefinition> PassiveSkills { get; set; } = new();
    public List<UltimateDefinition> Ultimates { get; set; } = new();
    public List<StanceDefinition> Stances { get; set; } = new();
    public float Damage { get; set; }
    public float SpeedMultiplier { get; set; } = 1.0f;
}

public class SkillDefinition
{
    public required string Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public required string Type { get; set; }
    public DamageData? Damage { get; set; }
    public float Radius { get; set; }
    public CostData? Cost { get; set; }
    public float Cooldown { get; set; }
    public float Range { get; set; }
    public required string Icon { get; set; }
}

public class CostData
{
    public required string Type { get; set; }
    public int Amount { get; set; }
}

public class PassiveDefinition
{
    public required string Id { get; set; }
    public required string Name { get; set; }
    public Dictionary<string, float> Effect { get; set; } = new();
}

public class UltimateDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Type { get; set; } = "";
    public DamageData? Damage { get; set; }
    public float Cooldown { get; set; }
}

public class StanceDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public Dictionary<string, float> Effects { get; set; } = new();
}