using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Entities = FallenEmpire.Client.Entities;
using GameData = FallenEmpire.Client.GameData;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class HotbarScreen : IScreen
    {
        private bool _isVisible = true;
        private Vector2 _position = new(400, 500);
        private Vector2 _size = new(400, 60);
        private List<HotbarSlot> _slots = new();
        private int _selectedSlot = -1;
        private SpriteFont? _font;
        
        private const int MaxSlots = 10;

        public string Name => "Hotbar";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 5;

        public HotbarScreen()
        {
            for (int i = 0; i < MaxSlots; i++)
            {
                _slots.Add(new HotbarSlot
                {
                    Index = i,
                    Position = new Vector2(_position.X + i * 42, _position.Y),
                    Size = new Vector2(40, 40)
                });
            }
        }

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _font = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Microsoft.Xna.Framework.Input.Keyboard.GetState();
            var keys = keyboard.GetPressedKeys();
            
            for (int i = 0; i < 10; i++)
            {
                var key = i switch
                {
                    0 => Microsoft.Xna.Framework.Input.Keys.D1,
                    1 => Microsoft.Xna.Framework.Input.Keys.D2,
                    2 => Microsoft.Xna.Framework.Input.Keys.D3,
                    3 => Microsoft.Xna.Framework.Input.Keys.D4,
                    4 => Microsoft.Xna.Framework.Input.Keys.D5,
                    5 => Microsoft.Xna.Framework.Input.Keys.D6,
                    6 => Microsoft.Xna.Framework.Input.Keys.D7,
                    7 => Microsoft.Xna.Framework.Input.Keys.D8,
                    8 => Microsoft.Xna.Framework.Input.Keys.D9,
                    9 => Microsoft.Xna.Framework.Input.Keys.D0,
                    _ => Microsoft.Xna.Framework.Input.Keys.None
                };

                if (keyboard.IsKeyDown(key))
                {
                    _selectedSlot = i;
                    UseSlot(i);
                    break;
                }
            }
        }

        public void Update(float deltaTime) { }

        private void UseSlot(int slotIndex)
        {
            if (slotIndex < 0 || slotIndex >= _slots.Count) return;
            
            var slot = _slots[slotIndex];
            if (slot.Item == null && slot.Skill == null) return;

            if (slot.Skill != null)
            {
                UseSkill(slot.Skill);
            }
            else if (slot.Item != null)
            {
                UseItem(slot.Item);
            }
        }

        private void UseSkill(GameData.GameSkillDefinition skill)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var canUse = GameData.SkillManager.Instance.CanUseSkill(skill.Id, player, 
                Combat.CombatManager.Instance.GetCooldownRemaining(player.Id, skill.Id));
            
            if (canUse)
            {
                var mousePos = Microsoft.Xna.Framework.Input.Mouse.GetState();
                var worldPos = GetWorldPosition(mousePos);
                
                var result = GameData.SkillManager.Instance.UseSkill(skill.Id, player, worldPos, null);
                
                if (result.Success)
                {
                    Combat.CombatManager.Instance.StartCooldown(player.Id, skill.Id, skill.Cooldown);
                    Console.WriteLine($"[Hotbar] Used skill: {skill.Name}");
                }
            }
        }

        private void UseItem(Entities.Item item)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            if (item.Type == Entities.ItemType.Potion)
            {
                if (item.Name.ToLower().Contains("health"))
                {
                    player.Health = Math.Min(player.MaxHealth, player.Health + 50);
                    player.Inventory.RemoveItem(item.Id);
                    Console.WriteLine($"[Hotbar] Used health potion");
                }
                else if (item.Name.ToLower().Contains("mana"))
                {
                    player.Mana = Math.Min(player.MaxMana, player.Mana + 30);
                    player.Inventory.RemoveItem(item.Id);
                    Console.WriteLine($"[Hotbar] Used mana potion");
                }
            }
        }

        private Vector2 GetWorldPosition(Microsoft.Xna.Framework.Input.MouseState mouseState)
        {
            var camera = FallenEmpire.Client.Core.Game.Instance?.Camera;
            if (camera != null)
            {
                var screenWidth = FallenEmpire.Client.Core.Game.Instance?.GraphicsDevice?.Viewport.Width ?? 800;
                var screenHeight = FallenEmpire.Client.Core.Game.Instance?.GraphicsDevice?.Viewport.Height ?? 600;
                
                return new Vector2(
                    mouseState.X + camera.Position.X - screenWidth / 2,
                    mouseState.Y + camera.Position.Y - screenHeight / 2
                );
            }
            return Vector2.Zero;
        }

        public void SetSlot(int index, Entities.Item? item, GameData.GameSkillDefinition? skill)
        {
            if (index < 0 || index >= _slots.Count) return;
            
            _slots[index].Item = item;
            _slots[index].Skill = skill;
            _slots[index].CooldownRemaining = 0;
        }

        public void UpdateCooldowns(float deltaTime)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            foreach (var slot in _slots)
            {
                if (slot.Skill != null)
                {
                    slot.CooldownRemaining = Combat.CombatManager.Instance.GetCooldownRemaining(player.Id, slot.Skill.Id);
                    slot.CooldownPercent = slot.CooldownRemaining / slot.Skill.Cooldown;
                }
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null || _font == null) return;

            foreach (var slot in _slots)
            {
                var isSelected = slot.Index == _selectedSlot;
                var color = isSelected ? Color.Yellow : Color.Gray;
                
                sb.Draw(sm.PixelTexture, new Rectangle((int)slot.Position.X, (int)slot.Position.Y, 
                    (int)slot.Size.X, (int)slot.Size.Y), new Color(30, 30, 40, 200));
                
                if (slot.CooldownPercent > 0)
                {
                    var cooldownHeight = (int)(slot.Size.Y * slot.CooldownPercent);
                    sb.Draw(sm.PixelTexture, new Rectangle((int)slot.Position.X, 
                        (int)(slot.Position.Y + slot.Size.Y - cooldownHeight),
                        (int)slot.Size.X, cooldownHeight), new Color(0, 0, 0, 150));
                }

                sb.DrawStringSafe(_font, (slot.Index + 1).ToString(), 
                    new Vector2(slot.Position.X + 2, slot.Position.Y + 2), Color.White);

                if (slot.Item != null)
                {
                    sb.DrawStringSafe(_font, slot.Item.Name.Substring(0, Math.Min(3, slot.Item.Name.Length)), 
                        slot.Position + new Vector2(5, 15), Color.Cyan);
                }
                else if (slot.Skill != null)
                {
                    sb.DrawStringSafe(_font, slot.Skill.Name.Substring(0, Math.Min(3, slot.Skill.Name.Length)), 
                        slot.Position + new Vector2(5, 15), Color.Yellow);
                }
            }
        }
    }

    public class HotbarSlot
    {
        public int Index { get; set; }
        public Vector2 Position { get; set; }
        public Vector2 Size { get; set; }
        public Entities.Item? Item { get; set; }
        public GameData.GameSkillDefinition? Skill { get; set; }
        public float CooldownRemaining { get; set; }
        public float CooldownPercent { get; set; }
    }
}