using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Input;
using System.Collections.Generic;
using System.Linq;
using GameData = FallenEmpire.Client.GameData;
using Entities = FallenEmpire.Client.Entities;
using CoreGame = FallenEmpire.Client.Core.Game;
using Item = FallenEmpire.Client.Entities.Item;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class MerchantScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(200, 100);
        private Vector2 _size = new(600, 500);
        private SpriteFont? _titleFont;
        private SpriteFont? _bodyFont;
        private int _selectedTab;
        private List<ShopItemDisplay> _shopItems = new();
        private int _selectedShopItem;
        private int _selectedInventoryItem;
        private GameData.NPCData? _currentNPC;

        public string Name => "Merchant";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 30;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch)
        {
            _titleFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(content, "Fonts/Body");
        }

        public void Show() => _isVisible = true;
        
        public void ShowWithNPC(GameData.NPCData npc)
        {
            _isVisible = true;
            _currentNPC = npc;
            _selectedTab = 0;
            LoadShopItems();
        }
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        private void LoadShopItems()
        {
            _shopItems.Clear();
            if (_currentNPC?.ShopItems == null) return;

            foreach (var shopItem in _currentNPC.ShopItems)
            {
                var template = GameData.ItemManager.Instance.GetAllTemplates().TryGetValue(shopItem.ItemId, out var t) ? t : null;
                if (template != null)
                {
                    _shopItems.Add(new ShopItemDisplay
                    {
                        ItemId = shopItem.ItemId,
                        Name = template.Name,
                        Price = shopItem.Price,
                        Quantity = shopItem.Quantity,
                        Description = template.Description
                    });
                }
            }
        }

        public void HandleInput()
        {
            var keyboard = Keyboard.GetState();

            if (keyboard.IsKeyDown(Keys.Escape) && !_awaitingKeyReleaseEsc)
            {
                _awaitingKeyReleaseEsc = true;
                Hide();
            }
            else if (!keyboard.IsKeyDown(Keys.Escape))
            {
                _awaitingKeyReleaseEsc = false;
            }

            if (keyboard.IsKeyDown(Keys.Tab) && !_awaitingKeyReleaseTab)
            {
                _awaitingKeyReleaseTab = true;
                _selectedTab = (_selectedTab + 1) % 2;
                _selectedShopItem = 0;
                _selectedInventoryItem = 0;
            }
            else if (!keyboard.IsKeyDown(Keys.Tab))
            {
                _awaitingKeyReleaseTab = false;
            }

            if (_selectedTab == 0)
            {
                if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
                {
                    _awaitingKeyReleaseUp = true;
                    _selectedShopItem = System.Math.Max(0, _selectedShopItem - 1);
                }
                else if (!keyboard.IsKeyDown(Keys.Up))
                {
                    _awaitingKeyReleaseUp = false;
                }

                if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
                {
                    _awaitingKeyReleaseDown = true;
                    _selectedShopItem = System.Math.Min(_shopItems.Count - 1, _selectedShopItem + 1);
                }
                else if (!keyboard.IsKeyDown(Keys.Down))
                {
                    _awaitingKeyReleaseDown = false;
                }

                if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
                {
                    _awaitingKeyReleaseEnter = true;
                    TryBuyItem();
                }
                else if (!keyboard.IsKeyDown(Keys.Enter))
                {
                    _awaitingKeyReleaseEnter = false;
                }
            }
            else
            {
                if (keyboard.IsKeyDown(Keys.Up) && !_awaitingKeyReleaseUp)
                {
                    _awaitingKeyReleaseUp = true;
                    var player = Entities.PlayerController.Instance?.Player;
                    if (player != null)
                        _selectedInventoryItem = System.Math.Max(0, _selectedInventoryItem - 1);
                }
                else if (!keyboard.IsKeyDown(Keys.Up))
                {
                    _awaitingKeyReleaseUp = false;
                }

                if (keyboard.IsKeyDown(Keys.Down) && !_awaitingKeyReleaseDown)
                {
                    _awaitingKeyReleaseDown = true;
                    var player = Entities.PlayerController.Instance?.Player;
                    if (player != null)
                        _selectedInventoryItem = System.Math.Min(player.Inventory.Items.Count - 1, _selectedInventoryItem + 1);
                }
                else if (!keyboard.IsKeyDown(Keys.Down))
                {
                    _awaitingKeyReleaseDown = false;
                }

                if (keyboard.IsKeyDown(Keys.Enter) && !_awaitingKeyReleaseEnter)
                {
                    _awaitingKeyReleaseEnter = true;
                    TrySellItem();
                }
                else if (!keyboard.IsKeyDown(Keys.Enter))
                {
                    _awaitingKeyReleaseEnter = false;
                }
            }
        }

        private bool _awaitingKeyReleaseEsc;
        private bool _awaitingKeyReleaseTab;
        private bool _awaitingKeyReleaseUp;
        private bool _awaitingKeyReleaseDown;
        private bool _awaitingKeyReleaseEnter;

        private void TryBuyItem()
        {
            if (_currentNPC == null || _selectedShopItem >= _shopItems.Count) return;

            var shopItem = _shopItems[_selectedShopItem];
            var player = Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            if (player.Inventory.Gold < shopItem.Price)
            {
                GameData.NPCManager.Instance.BuyItem(_currentNPC, shopItem.ItemId, 1, player);
            }
        }

        private void TrySellItem()
        {
            if (_currentNPC == null) return;

            var player = Entities.PlayerController.Instance?.Player;
            if (player == null || _selectedInventoryItem >= player.Inventory.Items.Count) return;

            var item = player.Inventory.Items[_selectedInventoryItem];
            GameData.NPCManager.Instance.SellItem(_currentNPC, item, player);
        }

        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;

            var sm = CoreGame.Instance?.ScreenManager;
            var sb = CoreGame.Instance?.SpriteBatch;
            if (sb == null || sm == null || _titleFont == null || _bodyFont == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y,
                (int)_size.X, (int)_size.Y), new Color(20, 20, 35, 245));
            DrawBorder(sb, sm);

            var title = _currentNPC?.Name ?? "Merchant";
            sb.DrawStringSafe(_titleFont, title, new Vector2(_position.X + 20, _position.Y + 15), Color.Gold);

            var tabs = new[] { "Buy", "Sell" };
            var tabX = (int)_position.X + 200;
            for (int i = 0; i < tabs.Length; i++)
            {
                var color = i == _selectedTab ? Color.Yellow : Color.Gray;
                sb.DrawStringSafe(_bodyFont, $"[{tabs[i]}]", new Vector2(tabX, _position.Y + 15), color);
                tabX += 60;
            }

            sb.DrawStringSafe(_bodyFont, "Tab: switch | Enter: buy/sell | Esc: close",
                new Vector2(_position.X + 20, _position.Y + 45), Color.DarkGray);

            if (_selectedTab == 0)
                DrawBuyPanel(sb, sm);
            else
                DrawSellPanel(sb, sm);

            DrawPlayerGold(sb, sm);
        }

        private void DrawBuyPanel(SpriteBatch sb, ScreenManager sm)
        {
            var y = _position.Y + 80;
            var player = Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            sb.DrawStringSafe(_bodyFont, $"Your Gold: {player.Inventory.Gold}", 
                new Vector2(_position.X + 20, y), Color.Gold);
            y += 30;

            sb.DrawStringSafe(_headerFont!, "Items for Sale:", 
                new Vector2(_position.X + 20, y), Color.White);
            y += 25;

            for (int i = 0; i < _shopItems.Count; i++)
            {
                var item = _shopItems[i];
                var isSelected = i == _selectedShopItem;
                var bgColor = isSelected ? new Color(50, 50, 70) : new Color(25, 25, 40);
                
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 20, (int)y, (int)_size.X - 40, 35), bgColor);
                
                var nameColor = isSelected ? Color.Yellow : Color.White;
                var canAfford = player.Inventory.Gold >= item.Price;
                sb.DrawStringSafe(_bodyFont, item.Name, new Vector2(_position.X + 30, y + 5), canAfford ? nameColor : Color.DarkGray);
                sb.DrawStringSafe(_bodyFont, $"Price: {item.Price}g", new Vector2(_position.X + 250, y + 5), Color.Gold);
                sb.DrawStringSafe(_bodyFont, $"Stock: {item.Quantity}", new Vector2(_position.X + 400, y + 5), Color.Cyan);
                
                y += 38;
            }
        }

        private void DrawSellPanel(SpriteBatch sb, ScreenManager sm)
        {
            var y = _position.Y + 80;
            var player = Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            sb.DrawStringSafe(_bodyFont, $"Your Gold: {player.Inventory.Gold}", 
                new Vector2(_position.X + 20, y), Color.Gold);
            y += 30;

            sb.DrawStringSafe(_bodyFont, "Your Items (sell value = 50% of price):", 
                new Vector2(_position.X + 20, y), Color.White);
            y += 25;

            for (int i = 0; i < player.Inventory.Items.Count; i++)
            {
                var item = player.Inventory.Items[i];
                var isSelected = i == _selectedInventoryItem;
                var bgColor = isSelected ? new Color(50, 50, 70) : new Color(25, 25, 40);
                
                sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + 20, (int)y, (int)_size.X - 40, 35), bgColor);
                
                var sellPrice = item.Price / 2;
                var nameColor = isSelected ? Color.Yellow : Color.White;
                sb.DrawStringSafe(_bodyFont, item.Name, new Vector2(_position.X + 30, y + 5), nameColor);
                sb.DrawStringSafe(_bodyFont, $"Sell: {sellPrice}g", new Vector2(_position.X + 300, y + 5), Color.Gold);
                
                y += 38;
            }
        }

        private void DrawPlayerGold(SpriteBatch sb, ScreenManager sm)
        {
            var player = Entities.PlayerController.Instance?.Player;
            if (player == null) return;

            sb.DrawStringSafe(_titleFont, $"Gold: {player.Inventory.Gold}",
                new Vector2(_position.X + _size.X - 150, _position.Y + 15), Color.Gold);
        }

        private SpriteFont? _headerFont => _titleFont;

        private void DrawBorder(SpriteBatch sb, ScreenManager sm)
        {
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y + (int)_size.Y - 3, (int)_size.X, 3), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X + (int)_size.X - 3, (int)_position.Y, 3, (int)_size.Y), new Color(140, 120, 80));
        }
    }

    public class ShopItemDisplay
    {
        public string ItemId { get; set; } = "";
        public string Name { get; set; } = "";
        public int Price { get; set; }
        public int Quantity { get; set; }
        public string Description { get; set; } = "";
    }
}