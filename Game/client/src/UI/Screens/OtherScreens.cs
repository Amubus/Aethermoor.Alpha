using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using System.Collections.Generic;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.UI.Screens
{
    public class QuestScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(200, 100);
        private Vector2 _size = new(500, 400);
        private List<QuestDisplay> _activeQuests = new();
        private List<QuestDisplay> _completedQuests = new();

        public string Name => "Quests";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            sb.DrawString(sm.TitleFont, "Quests", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var y = (int)_position.Y + 50;
            sb.DrawString(sm.HeaderFont, "Active Quests", new Vector2(_position.X + 20, y), Color.Yellow);
            y += 30;

            foreach (var quest in _activeQuests)
            {
                sb.DrawString(sm.BodyFont, quest.Title, new Vector2(_position.X + 20, y), Color.White);
                y += 20;
                sb.DrawString(sm.BodyFont, $"  {quest.Objective}", new Vector2(_position.X + 30, y), Color.Gray);
                y += 20;
                sb.DrawString(sm.BodyFont, $"  {quest.CurrentCount}/{quest.RequiredCount}", new Vector2(_position.X + 30, y), Color.Cyan);
                y += 30;
            }
        }

        public void LoadQuests(List<Quest> quests)
        {
            _activeQuests.Clear();
            _completedQuests.Clear();
            
            foreach (var quest in quests)
            {
                if (quest.IsCompleted)
                    _completedQuests.Add(new QuestDisplay { Title = quest.Title });
                else
                    _activeQuests.Add(new QuestDisplay 
                    { 
                        Title = quest.Title, 
                        Objective = quest.ObjectiveDescription,
                        CurrentCount = quest.CurrentCount,
                        RequiredCount = quest.RequiredCount
                    });
            }
        }
    }

    public class QuestDisplay
    {
        public string Title { get; set; } = "";
        public string Objective { get; set; } = "";
        public int CurrentCount { get; set; }
        public int RequiredCount { get; set; }
    }

    public class Quest
    {
        public string Id { get; set; } = "";
        public string Title { get; set; } = "";
        public string Description { get; set; } = "";
        public string ObjectiveDescription { get; set; } = "";
        public string TargetId { get; set; } = "";
        public QuestType Type { get; set; }
        public int CurrentCount { get; set; }
        public int RequiredCount { get; set; }
        public int ExperienceReward { get; set; }
        public int GoldReward { get; set; }
        public List<Item> ItemRewards { get; set; } = new();
        public bool IsCompleted => CurrentCount >= RequiredCount;
    }

    public enum QuestType
    {
        Kill,
        Collect,
        TalkTo,
        Explore,
        Craft
    }

    public class CraftingScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 80);
        private Vector2 _size = new(700, 520);
        private List<CraftingRecipe> _recipes = new();
        private CraftingRecipe? _selectedRecipe;
        private Item? _selectedItem;
        private int _selectedTab;
        private string _craftingMessage = "";

        public string Name => "Crafting";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void LoadRecipes(List<CraftingRecipe> recipes) => _recipes = recipes;

        public void SetSelectedItem(Item? item) => _selectedItem = item;

        public void ApplyCurrency(string currencyId)
        {
            if (_selectedItem == null)
            {
                _craftingMessage = "Select an item first";
                return;
            }

            var result = GameData.CraftingManager.Instance.ApplyCurrency(_selectedItem, currencyId);
            _craftingMessage = result.Message;
            
            if (result.ItemDestroyed)
                _selectedItem = null;
        }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            sb.DrawString(sm.TitleFont, "Crafting", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            var tabs = new[] { "Currency", "Recipes", "Inventory" };
            var tabX = (int)_position.X + 20;
            var tabY = (int)_position.Y + 40;
            
            for (int i = 0; i < tabs.Length; i++)
            {
                var color = i == _selectedTab ? Color.Yellow : Color.Gray;
                sb.DrawString(sm.HeaderFont, tabs[i], new Vector2(tabX, tabY), color);
                tabX += 100;
            }

            if (_selectedTab == 0)
            {
                DrawCurrencyTab(sb, sm);
            }
            else if (_selectedTab == 1)
            {
                DrawRecipesTab(sb, sm);
            }
            else
            {
                DrawInventoryTab(sb, sm);
            }

            if (!string.IsNullOrEmpty(_craftingMessage))
            {
                sb.DrawString(sm.BodyFont, _craftingMessage, new Vector2(_position.X + 20, _position.Y + _size.Y - 30), Color.Orange);
            }
        }

        private void DrawCurrencyTab(SpriteBatch sb, ScreenManager sm)
        {
            var currencyY = (int)_position.Y + 80;
            var currencies = new(string Name, string Id, int Stack)[]
            {
                ("Aether Orb", "aether_orb", 100),
                ("Soul Orb", "soul_orb", 50),
                ("Chaos Orb", "chaos_orb", 25),
                ("Exalted Orb", "exalted_orb", 10),
                ("Divine Orb", "divine_orb", 5),
                ("Eternal Orb", "eternal_orb", 1)
            };

            sb.DrawString(sm.BodyFont, "Currency Items - Click to apply:", new Vector2(_position.X + 20, currencyY), Color.White);
            currencyY += 30;

            foreach (var (name, id, stack) in currencies)
            {
                var color = _selectedItem != null ? Color.LightGreen : Color.Gray;
                sb.DrawString(sm.BodyFont, $"{name} (x{stack})", new Vector2(_position.X + 20, currencyY), color);
                currencyY += 25;
            }

            if (_selectedItem != null)
            {
                currencyY += 20;
                sb.DrawString(sm.HeaderFont, $"Selected: {_selectedItem.Name}", new Vector2(_position.X + 20, currencyY), Color.Cyan);
                currencyY += 25;
                sb.DrawString(sm.BodyFont, $"Quality: {_selectedItem.Quality}", new Vector2(_position.X + 20, currencyY), Color.Yellow);
            }
        }

        private void DrawRecipesTab(SpriteBatch sb, ScreenManager sm)
        {
            var recipeY = (int)_position.Y + 80;
            sb.DrawString(sm.BodyFont, "Crafting Recipes:", new Vector2(_position.X + 20, recipeY), Color.White);
            recipeY += 30;

            foreach (var recipe in _recipes)
            {
                var isSelected = _selectedRecipe == recipe;
                var color = isSelected ? Color.Yellow : Color.Gray;
                sb.DrawString(sm.BodyFont, recipe.Name, new Vector2(_position.X + 20, recipeY), color);
                recipeY += 25;

                foreach (var mat in recipe.RequiredMaterials)
                {
                    sb.DrawString(sm.BodyFont, $"  - {mat.Key}: {mat.Value}", new Vector2(_position.X + 30, recipeY), Color.DarkGray);
                    recipeY += 20;
                }
                recipeY += 10;
            }
        }

        private void DrawInventoryTab(SpriteBatch sb, ScreenManager sm)
        {
            var invY = (int)_position.Y + 80;
            sb.DrawString(sm.BodyFont, "Inventory - Select item in inventory screen first:", new Vector2(_position.X + 20, invY), Color.White);
            invY += 30;

            if (_selectedItem != null)
            {
                sb.DrawString(sm.HeaderFont, $"Selected: {_selectedItem.Name}", new Vector2(_position.X + 20, invY), Color.Gold);
                invY += 25;
                sb.DrawString(sm.BodyFont, $"Quality: {_selectedItem.Quality}", new Vector2(_position.X + 20, invY), Color.Yellow);
                invY += 25;
                sb.DrawString(sm.BodyFont, $"Level: {_selectedItem.Level}", new Vector2(_position.X + 20, invY), Color.Cyan);
            }
            else
            {
                sb.DrawString(sm.BodyFont, "No item selected", new Vector2(_position.X + 20, invY), Color.Gray);
            }
        }
    }

    public class CraftingRecipe
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public Item? Result { get; set; }
        public Dictionary<string, int> RequiredMaterials { get; set; } = new();
    }

    public class GuildScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(150, 80);
        private Vector2 _size = new(700, 520);
        private Guild? _guild;

        public string Name => "Guild";
        public bool IsModal => false;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 10;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            sb.DrawString(sm.TitleFont, "Guild", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);

            if (_guild != null)
            {
                sb.DrawString(sm.HeaderFont, _guild.Name, new Vector2(_position.X + 20, _position.Y + 50), Color.Cyan);
                sb.DrawString(sm.BodyFont, $"Level: {_guild.Level}  Members: {_guild.Members.Count}/{_guild.MaxMembers}", new Vector2(_position.X + 20, _position.Y + 80), Color.Gray);
            }
            else
            {
                sb.DrawString(sm.BodyFont, "You are not in a guild. Press Create or Join to start.", new Vector2(_position.X + 20, _position.Y + 80), Color.Gray);
            }
        }
    }

    public class Guild
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public int MaxMembers { get; set; } = 50;
        public List<GuildMember> Members { get; set; } = new();
        public long BankGold { get; set; }
    }

    public class GuildMember
    {
        public string Name { get; set; } = "";
        public GuildRank Rank { get; set; }
        public bool IsOnline { get; set; }
    }

    public enum GuildRank
    {
        Leader, Officer, Member, Recruit
    }

    public class OptionsScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(200, 100);
        private Vector2 _size = new(500, 400);

        public string Name => "Options";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 100;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(10, 10, 20, 240));
            sb.DrawString(sm.TitleFont, "Options", new Vector2(_position.X + 20, _position.Y + 10), Color.Gold);
            sb.DrawString(sm.BodyFont, "Press ESC to close", new Vector2(_position.X + _size.X - 150, _position.Y + 10), Color.Gray);
        }
    }

    public class PauseScreen : IScreen
    {
        private bool _isVisible;
        private Vector2 _position = new(300, 150);
        private Vector2 _size = new(300, 350);

        public string Name => "Pause";
        public bool IsModal => true;
        public bool IsVisible { get => _isVisible; set => _isVisible = value; }
        public int ZIndex => 50;

        public void Initialize(ContentManager content, SpriteBatch spriteBatch) { }
        public void Show() => _isVisible = true;
        public void Hide() => _isVisible = false;
        public void Toggle() => _isVisible = !_isVisible;
        public void OnShow() { }
        public void OnHide() { }

        public void HandleInput() { }
        public void Update(float deltaTime) { }

        public void Draw(float deltaTime)
        {
            if (!_isVisible) return;
            
            var sm = FallenEmpire.Client.Core.Game.Instance?.ScreenManager;
            var sb = FallenEmpire.Client.Core.Game.Instance?.SpriteBatch;
            if (sm == null || sb == null) return;

            sb.Draw(sm.PixelTexture, new Rectangle((int)_position.X, (int)_position.Y, (int)_size.X, (int)_size.Y), new Color(20, 20, 30, 230));
            
            var items = new[] { "Resume", "Character", "Skills", "Inventory", "Map", "Quests", "Party", "Guild", "Options", "Exit" };
            var y = (int)_position.Y + 30;
            
            foreach (var item in items)
            {
                sb.DrawString(sm.HeaderFont, item, new Vector2(_position.X + 50, y), Color.White);
                y += 30;
            }
        }
    }
}
