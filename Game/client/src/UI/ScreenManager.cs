using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Content;
using System.Collections.Generic;
using FallenEmpire.Client.UI.Screens;
using FallenEmpire.Client.Core;

namespace FallenEmpire.Client.UI
{
    public class ScreenManager
    {
        private Dictionary<string, IScreen> _screens = new();
        private List<IScreen> _visibleScreens = new();
        private IScreen? _modalScreen;
        private SpriteBatch _spriteBatch;
        private ContentManager _content;
        private SpriteFont? _titleFont;
        private SpriteFont? _headerFont;
        private SpriteFont? _bodyFont;
        private SpriteFont? _chatFont;
        private Texture2D? _pixelTexture;

        public SpriteFont? TitleFont => _titleFont;
        public SpriteFont? HeaderFont => _headerFont ?? _titleFont;
        public SpriteFont? BodyFont => _bodyFont;
        public SpriteFont? ChatFont => _chatFont;
        public Texture2D? PixelTexture => _pixelTexture;

        public ScreenManager(ContentManager content, SpriteBatch spriteBatch)
        {
            _content = content;
            _spriteBatch = spriteBatch;
            InitializeScreens();
            LoadAssets();
        }

        private void InitializeScreens()
        {
            var inventory = new InventoryScreen();
            var character = new CharacterScreen();
            var skills = new SkillsScreen();
            var map = new MapScreen();
            var chat = new ChatScreen();
            var party = new PartyScreen();
            var quests = new QuestScreen();
            var crafting = new CraftingScreen();
            var guild = new GuildScreen();
            var options = new OptionsScreen();
            var pause = new PauseScreen();

            _screens["inventory"] = inventory;
            _screens["character"] = character;
            _screens["skills"] = skills;
            _screens["map"] = map;
            _screens["chat"] = chat;
            _screens["party"] = party;
            _screens["quests"] = quests;
            _screens["crafting"] = crafting;
            _screens["guild"] = guild;
            _screens["options"] = options;
            _screens["pause"] = pause;

            foreach (var screen in _screens.Values)
            {
                screen.Initialize(_content, _spriteBatch);
            }
        }

        private void LoadAssets()
        {
            _titleFont = SafeContentLoader.LoadFontSafe(_content, "Fonts/Title");
            _bodyFont = SafeContentLoader.LoadFontSafe(_content, "Fonts/Body");
            _chatFont = SafeContentLoader.LoadFontSafe(_content, "Fonts/Chat");
            _headerFont = SafeContentLoader.LoadFontSafe(_content, "Fonts/Header");

            _pixelTexture = new Texture2D(_spriteBatch.GraphicsDevice, 1, 1);
            _pixelTexture.SetData(new[] { Color.White });
        }

        public void Update(float deltaTime)
        {
            if (_modalScreen != null)
            {
                _modalScreen.Update(deltaTime);
                return;
            }

            foreach (var screen in _visibleScreens)
            {
                screen.Update(deltaTime);
            }
        }

        public void Draw(float deltaTime)
        {
            foreach (var screen in _visibleScreens)
            {
                if (screen.IsVisible)
                    screen.Draw(deltaTime);
            }

            _modalScreen?.Draw(deltaTime);
        }

        public void ShowScreen(string name)
        {
            if (_screens.TryGetValue(name, out var screen))
            {
                screen.Show();
                if (!_visibleScreens.Contains(screen))
                    _visibleScreens.Add(screen);
                screen.OnShow();
            }
        }

        public void HideScreen(string name)
        {
            if (_screens.TryGetValue(name, out var screen))
            {
                screen.Hide();
                _visibleScreens.Remove(screen);
                screen.OnHide();
            }
        }

        public void ToggleScreen(string name)
        {
            if (_screens.TryGetValue(name, out var screen))
            {
                if (screen.IsVisible)
                    HideScreen(name);
                else
                    ShowScreen(name);
            }
        }

        public void ShowModal(string name)
        {
            if (_screens.TryGetValue(name, out var screen))
            {
                _modalScreen = screen;
                screen.Show();
                screen.OnShow();
            }
        }

        public void HideModal()
        {
            if (_modalScreen != null)
            {
                _modalScreen.OnHide();
                _modalScreen = null;
            }
        }

        public T? GetScreen<T>(string name) where T : class
        {
            if (_screens.TryGetValue(name, out var screen))
                return screen as T;
            return null;
        }

        public void RegisterScreen(string name, IScreen screen)
        {
            if (!_screens.ContainsKey(name))
            {
                _screens[name] = screen;
            }
        }

        public void DrawUI(float deltaTime)
        {
            var modal = _modalScreen;
            if (modal != null && modal.IsVisible)
            {
                modal.Draw(deltaTime);
                return;
            }

            foreach (var screen in _visibleScreens)
            {
                if (screen.IsVisible)
                    screen.Draw(deltaTime);
            }
        }

        public bool IsAnyScreenVisible()
        {
            foreach (var screen in _screens.Values)
            {
                if (screen.IsVisible && !screen.IsModal)
                    return true;
            }
            return false;
        }

        public void HandleInput()
        {
            _modalScreen?.HandleInput();

            if (_modalScreen == null)
            {
                foreach (var screen in _visibleScreens)
                {
                    if (screen.IsVisible)
                        screen.HandleInput();
                }
            }
        }
    }

    public interface IScreen
    {
        string Name { get; }
        bool IsModal { get; }
        bool IsVisible { get; set; }
        int ZIndex { get; }

        void Initialize(ContentManager content, SpriteBatch spriteBatch);
        void Update(float deltaTime);
        void Draw(float deltaTime);
        void OnShow();
        void OnHide();
        void HandleInput();

        void Show();
        void Hide();
        void Toggle();
    }
}
