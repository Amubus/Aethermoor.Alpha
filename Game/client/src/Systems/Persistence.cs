using System;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using FallenEmpire.Client.Entities;
using FallenEmpire.Client.World;
using FallenEmpire.Client.UI.Screens;

namespace FallenEmpire.Client.Systems
{
    public class SaveManager
    {
        private static SaveManager? _instance;
        public static SaveManager Instance => _instance ??= new SaveManager();

        private readonly string _saveDirectory;
        private readonly string _currentSavePath;

        public SaveManager()
        {
            _saveDirectory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "saves");
            Directory.CreateDirectory(_saveDirectory);
            _currentSavePath = Path.Combine(_saveDirectory, "current_save.json");
        }

        public void SaveGame(Player player, WorldManager world)
        {
            var saveData = new SaveData
            {
                Player = CreatePlayerSaveData(player),
                World = CreateWorldSaveData(world),
                SavedAt = DateTime.Now,
                Version = "1.0.0"
            };

            var json = JsonConvert.SerializeObject(saveData, Formatting.Indented);
            File.WriteAllText(_currentSavePath, json);
        }

        public SaveData? LoadGame()
        {
            if (!File.Exists(_currentSavePath))
                return null;

            try
            {
                var json = File.ReadAllText(_currentSavePath);
                return JsonConvert.DeserializeObject<SaveData>(json);
            }
            catch
            {
                return null;
            }
        }

        public bool HasSaveFile()
        {
            return File.Exists(_currentSavePath);
        }

        public void DeleteSave()
        {
            if (File.Exists(_currentSavePath))
                File.Delete(_currentSavePath);
        }

        private PlayerSaveData CreatePlayerSaveData(Player player)
        {
            return new PlayerSaveData
            {
                Name = player.Name,
                Level = player.Level,
                Experience = player.Experience,
                CharacterClass = player.CharacterClass,
                PositionX = player.Position.X,
                PositionY = player.Position.Y,
                Gold = player.Gold,
                Attributes = new AttributesSaveData
                {
                    Strength = player.Attributes.Strength,
                    Dexterity = player.Attributes.Dexterity,
                    Intelligence = player.Attributes.Intelligence,
                    Vitality = player.Attributes.Vitality,
                    Wisdom = player.Attributes.Wisdom
                },
                SkillPoints = player.SkillPoints,
                PassiveSkillPoints = player.PassiveSkillPoints,
                CurrentZone = player.CurrentZone,
                CurrentBiome = player.CurrentBiome
            };
        }

        private WorldSaveData CreateWorldSaveData(WorldManager world)
        {
            return new WorldSaveData
            {
                CurrentZone = world.CurrentZone,
                WorldTime = world.WorldTime,
                IsDaytime = world.IsDaytime
            };
        }
    }

    public class SaveData
    {
        public PlayerSaveData Player { get; set; } = new();
        public WorldSaveData World { get; set; } = new();
        public DateTime SavedAt { get; set; }
        public string Version { get; set; } = "";
    }

    public class PlayerSaveData
    {
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public int Experience { get; set; }
        public string CharacterClass { get; set; } = "";
        public float PositionX { get; set; }
        public float PositionY { get; set; }
        public int Gold { get; set; }
        public AttributesSaveData Attributes { get; set; } = new();
        public int SkillPoints { get; set; }
        public int PassiveSkillPoints { get; set; }
        public string CurrentZone { get; set; } = "";
        public string CurrentBiome { get; set; } = "";
    }

    public class AttributesSaveData
    {
        public int Strength { get; set; }
        public int Dexterity { get; set; }
        public int Intelligence { get; set; }
        public int Vitality { get; set; }
        public int Wisdom { get; set; }
    }

    public class WorldSaveData
    {
        public string CurrentZone { get; set; } = "";
        public float WorldTime { get; set; }
        public bool IsDaytime { get; set; }
    }

    public class ParticleSystem
    {
        private List<Particle> _particles = new();

        public void Emit(ParticleEmitter emitter)
        {
            for (int i = 0; i < emitter.Count; i++)
            {
                _particles.Add(new Particle
                {
                    Position = emitter.Position + new Microsoft.Xna.Framework.Vector2(
                        (float)(new Random().NextDouble() * emitter.Spread - emitter.Spread / 2),
                        (float)(new Random().NextDouble() * emitter.Spread - emitter.Spread / 2)
                    ),
                    Velocity = new Microsoft.Xna.Framework.Vector2(
                        (float)(new Random().NextDouble() * 2 - 1) * emitter.Speed,
                        (float)(new Random().NextDouble() * 2 - 1) * emitter.Speed
                    ),
                    Color = emitter.Color,
                    Size = emitter.Size,
                    Lifetime = emitter.Lifetime,
                    Age = 0
                });
            }
        }

        public void Update(float deltaTime)
        {
            for (int i = 0; i < _particles.Count; i++)
            {
                var p = _particles[i];
                var newPos = p.Position + p.Velocity * deltaTime;
                var newVel = new Microsoft.Xna.Framework.Vector2(p.Velocity.X, p.Velocity.Y + 50 * deltaTime);
                p.Position = newPos;
                p.Velocity = newVel;
                p.Age += deltaTime;
            }

            _particles.RemoveAll(p => p.Age >= p.Lifetime);
        }

        public void Draw(Microsoft.Xna.Framework.Graphics.SpriteBatch sb, Microsoft.Xna.Framework.Graphics.Texture2D? texture)
        {
            foreach (var p in _particles)
            {
                var alpha = 1 - (p.Age / p.Lifetime);
                var color = p.Color * alpha;
                var size = p.Size * alpha;
                
                if (texture != null)
                {
                    sb.Draw(texture, p.Position, color);
                }
                else
                {
                    // Draw simple rectangle
                    var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
                    if (sm?.PixelTexture != null)
                        sb.Draw(sm.PixelTexture, new Microsoft.Xna.Framework.Rectangle(
                            (int)p.Position.X, (int)p.Position.Y, (int)size, (int)size), color);
                }
            }
        }
    }

    public class Particle
    {
        public Microsoft.Xna.Framework.Vector2 Position { get; set; }
        public Microsoft.Xna.Framework.Vector2 Velocity { get; set; }
        public Microsoft.Xna.Framework.Color Color { get; set; }
        public float Size { get; set; }
        public float Lifetime { get; set; }
        public float Age { get; set; }
    }

    public class ParticleEmitter
    {
        public Microsoft.Xna.Framework.Vector2 Position { get; set; }
        public int Count { get; set; } = 10;
        public float Speed { get; set; } = 50;
        public float Spread { get; set; } = 10;
        public float Size { get; set; } = 5;
        public float Lifetime { get; set; } = 1;
        public Microsoft.Xna.Framework.Color Color { get; set; } = Microsoft.Xna.Framework.Color.White;
    }

    public class DamageNumber
    {
        public Microsoft.Xna.Framework.Vector2 Position { get; set; }
        public float Value { get; set; }
        public bool IsCritical { get; set; }
        public float Age { get; set; }
        public float Lifetime => 1.0f;
    }

    public class DamageNumberManager
    {
        private List<DamageNumber> _numbers = new();

        public void Spawn(Vector2 position, float damage, bool isCrit)
        {
            _numbers.Add(new DamageNumber
            {
                Position = position,
                Value = damage,
                IsCritical = isCrit,
                Age = 0
            });
        }

        public void Update(float deltaTime)
        {
            for (int i = 0; i < _numbers.Count; i++)
            {
                var dn = _numbers[i];
                var newPos = new Microsoft.Xna.Framework.Vector2(dn.Position.X, dn.Position.Y - 30 * deltaTime);
                dn.Position = newPos;
                dn.Age += deltaTime;
            }

            _numbers.RemoveAll(dn => dn.Age >= dn.Lifetime);
        }

        public void Draw(Microsoft.Xna.Framework.Graphics.SpriteBatch sb, Microsoft.Xna.Framework.Graphics.SpriteFont? font)
        {
            if (font == null) return;

            foreach (var dn in _numbers)
            {
                var color = dn.IsCritical ? Microsoft.Xna.Framework.Color.Yellow : Microsoft.Xna.Framework.Color.White;
                var text = ((int)dn.Value).ToString();
                var scale = dn.IsCritical ? 1.5f : 1.0f;
                
                sb.DrawString(font, text, dn.Position, color, 0, Microsoft.Xna.Framework.Vector2.Zero, scale, 
                    Microsoft.Xna.Framework.Graphics.SpriteEffects.None, 0);
            }
        }
    }
}
