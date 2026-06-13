using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Content;
using System.Collections.Generic;
using System.Linq;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.Entities;
using GameData = FallenEmpire.Client.GameData;
using Item = FallenEmpire.Client.Entities.Item;

namespace FallenEmpire.Client.UI.Screens
{
    public class InventoryScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 80);
        private Vector2 _size = new(700, 520);
        private List<InventorySlot> _slots = new();
        private int _selectedTab;
        private bool _isDragging;
        private InventorySlot? _draggedSlot;
        private Item? _draggedItem;
        private SpriteFont? _titleFont;
        private SpriteFont? _headerFont;
        private SpriteFont? _bodyFont;

        public string Name => "Inventory";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public InventoryScreen()
        {
            for (int y = 0; y < 6; y++)
                for (int x = 0; x < 6; x++)
                    _slots.Add(new InventorySlot { GridX = x, GridY = y });
        }

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _headerFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Header");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();

            if (keyboard.IsKeyDown(Keys.Tab) && !_awaitingKeyReleaseTab)
            {
                _awaitingKeyReleaseTab = true;
                _selectedTab = (_selectedTab + 1) % 3;
            }
            else if (!keyboard.IsKeyDown(Keys.Tab))
            {
                _awaitingKeyReleaseTab = false;
            }

            if (keyboard.IsKeyDown(Keys.I) && !_awaitingKeyReleaseI)
            {
                _awaitingKeyReleaseI = true;
                Hide();
            }
            else if (!keyboard.IsKeyDown(Keys.I))
            {
                _awaitingKeyReleaseI = false;
            }
        }

        private bool _awaitingKeyReleaseTab;
        private bool _awaitingKeyReleaseI;

        public void Update(float deltaTime)
        {
            var mouse = Mouse.GetState();
            var mousePos = new Point(mouse.X, mouse.Y);

            foreach (var slot in _slots)
            {
                var rect = new Rectangle((int)_position.X + 20 + slot.GridX * 50, (int)_position.Y + 80 + slot.GridY * 50, 46, 46);
                slot.IsHovered = rect.Contains(mousePos);
            }
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var coreGame = FallenEmpire.Client.Core.Game.Instance;
            var sm = coreGame?.ScreenManager;
            var sb = coreGame?.SpriteBatch;
            if (sm == null || sb == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            DrawBorder(sb, sm);

            sb.DrawStringSafe(_titleFont, "Inventory", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var tabs = new[] { "All Items", "Equipment", "Consumables" };
            var tabX = (int)_position.X + 20;
            var tabY = (int)_position.Y + 45;
            for (int i = 0; i < tabs.Length; i++)
            {
                var color = i == _selectedTab ? Color.Yellow : Color.Gray;
                sb.DrawStringSafe(_bodyFont, tabs[i], new Vector2(tabX, tabY), color);
                tabX += 100;
            }

            DrawInventoryGrid(sb, sm);
            DrawEquipmentPanel(sb, sm);
            DrawGold(sb, sm);
        }

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 3, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 3, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
        }

        private void DrawInventoryGrid(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var items = _selectedTab switch
            {
                0 => player.Inventory.Items,
                1 => player.Inventory.Items.Where(i => i.Type == ItemType.Weapon || i.Type == ItemType.Armor || IsAccessory(i.Type)).ToList(),
                2 => player.Inventory.Items.Where(i => i.Type == ItemType.Potion || i.Type == ItemType.Scroll).ToList(),
                _ => player.Inventory.Items
            };

            for (int i = 0; i < _slots.Count; i++)
            {
                var slot = _slots[i];
                var x = (int)_position.X + 20 + slot.GridX * 50;
                var y = (int)_position.Y + 80 + slot.GridY * 50;

                var bgColor = slot.IsHovered ? new Color(50, 50, 70) : new Color(30, 30, 50);
                sb.Draw(sm.PixelTexture, new Rectangle(x, y, 46, 46), bgColor);
                sb.Draw(sm.PixelTexture, new Rectangle(x, y, 46, 1), new Color(80, 80, 100));
                sb.Draw(sm.PixelTexture, new Rectangle(x, y, 1, 46), new Color(80, 80, 100));

                if (i < items.Count)
                {
                    var item = items[i];
                    var itemColor = GetItemRarityColor(item.Quality);
                    sb.DrawStringSafe(_bodyFont, item.Name.Substring(0, Math.Min(3, item.Name.Length)),
                        new Vector2(x + 2, y + 2), itemColor);
                    
                    if (item.IsStackable && item.Quantity > 1)
                    {
                        sb.DrawStringSafe(_bodyFont, item.Quantity.ToString(),
                            new Vector2(x + 30, y + 30), Color.White);
                    }
                }
            }
        }

        private void DrawEquipmentPanel(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var eqX = (int)_position.X + 400;
            var eqY = (int)_position.Y + 80;

            sb.DrawStringSafe(_headerFont, "Equipment", new Vector2(eqX, eqY - 25), Color.White);

            var equipSlots = new[]
            {
                ("Weapon", player.Equipment.Weapon),
                ("Armor", player.Equipment.Armor),
                ("Helmet", player.Equipment.Helmet),
                ("Gloves", player.Equipment.Gloves),
                ("Boots", player.Equipment.Boots),
                ("Shield", player.Equipment.Shield),
                ("Ring 1", player.Equipment.Ring1),
                ("Ring 2", player.Equipment.Ring2),
                ("Amulet", player.Equipment.Amulet),
                ("Belt", player.Equipment.Belt)
            };

            var slotY = eqY;
            foreach (var (slotName, item) in equipSlots)
            {
                sb.Draw(sm.PixelTexture, new Rectangle(eqX, slotY, 130, 36), new Color(30, 30, 50));
                sb.DrawStringSafe(_bodyFont, slotName + ":", new Vector2(eqX + 5, slotY + 8), Color.Gray);

                if (item != null)
                {
                    var itemColor = GetItemRarityColor(item.Quality);
                    sb.DrawStringSafe(_bodyFont, item.Name, new Vector2(eqX + 70, slotY + 8), itemColor);
                }
                else
                {
                    sb.DrawStringSafe(_bodyFont, "(Empty)", new Vector2(eqX + 70, slotY + 8), Color.DarkGray);
                }
                slotY += 38;
            }
        }

        private void DrawGold(SpriteBatch sb, ScreenManager sm)
        {
            var player = FallenEmpire.Client.Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            var goldText = $"Gold: {player.Inventory.Gold}";
            sb.DrawStringSafe(_headerFont, goldText, new Vector2(_position.X + _size.X - 150, _position.Y + 10), Color.Gold);
        }

        private Color GetItemRarityColor(ItemQuality quality)
        {
            return quality switch
            {
                ItemQuality.Common => Color.Gray,
                ItemQuality.Uncommon => Color.Green,
                ItemQuality.Rare => Color.Yellow,
                ItemQuality.Epic => Color.Magenta,
                ItemQuality.Legendary => Color.Orange,
                ItemQuality.Mythic => Color.Red,
                _ => Color.White
            };
        }

        private bool IsAccessory(ItemType type)
        {
            return type == ItemType.Ring || type == ItemType.Amulet || type == ItemType.Belt;
        }

        public void LoadPlayerInventory(PlayerData player)
        {
            for (int i = 0; i < player.Inventory.Items.Count && i < _slots.Count; i++)
            {
                _slots[i].Item = player.Inventory.Items[i];
            }
        }
    }

    public class InventorySlot
    {
        public int GridX { get; set; }
        public int GridY { get; set; }
        public Item? Item { get; set; }
        public bool IsHovered { get; set; }
    }
}