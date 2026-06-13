using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using FallenEmpire.Client.Rendering;
using FallenEmpire.Client.Rendering.Sprites;
using FallenEmpire.Client.UI;
using FallenEmpire.Client.UI.Screens;
using FallenEmpire.Client.Input;
using FallenEmpire.Client.Network;
using FallenEmpire.Client.Audio;
using FallenEmpire.Client.World;
using FallenEmpire.Client.Combat;
using FallenEmpire.Client.Entities;
using System.IO;
using CharacterManager = FallenEmpire.Client.GameData.CharacterManager;
using ZoneManager = FallenEmpire.Client.World.GameZoneManager;
using CodexManager = FallenEmpire.Client.GameData.CodexManager;
using ItemManager = FallenEmpire.Client.GameData.ItemManager;
using GemManager = FallenEmpire.Client.GameData.GemManager;
using CraftingManager = FallenEmpire.Client.GameData.CraftingManager;
using LootDropManager = FallenEmpire.Client.GameData.LootDropManager;
using QuestManager = FallenEmpire.Client.GameData.QuestManager;
using NPCManager = FallenEmpire.Client.GameData.NPCManager;
using SaveManager = FallenEmpire.Client.GameData.SaveManager;
using StatCalculator = FallenEmpire.Client.GameData.StatCalculator;
using ResilienceManager = FallenEmpire.Client.GameData.ResilienceManager;
using ZoneTransitionManager = FallenEmpire.Client.GameData.ZoneTransitionManager;
using ClientPredictionManager = FallenEmpire.Client.GameData.ClientPredictionManager;

namespace FallenEmpire.Client.Core;

public enum GameState
{
    Login,
    CharacterSelection,
    ClassSelection,
    Playing,
    Paused,
    GameOver
}

public class Game : Microsoft.Xna.Framework.Game
{
    private GraphicsDeviceManager _graphics;
    private ScreenManager _screenManager = null!;
    private InputManager _inputManager = null!;
    private NetworkManager _networkManager = null!;
    private AudioManager _audioManager = null!;
    private IsometricRenderer _renderer = null!;
    private GameConfiguration _config = new();

    private SpriteBatch _spriteBatch = null!;
    private Camera _camera = null!;
    private Logger _logger;
    private CharacterManager _characterManager;
    private GameState _gameState;
    private CharacterSelectionScreen? _characterSelectionScreen;
    private ClassSelectionScreen? _classSelectionScreen;
    private CodexScreen? _codexScreen;
    private SubclassSelectionScreen? _subclassSelectionScreen;
    private WorldRenderer _worldRenderer = null!;
    private EnemyManager _enemyManager = null!;
    private HotbarScreen _hotbarScreen = null!;
    private QuestLogScreen _questLogScreen = null!;
    private CharacterScreen _characterScreen = null!;
    private InventoryScreen _inventoryScreen = null!;
    private NPCHUD _npcHud = null!;
    private Minimap _minimap = null!;
    private QuestTracker _questTracker = null!;
    private PlayerStatusBar _playerStatusBar = null!;
    private GameChatScreen _chatScreen = null!;
    private GamePartyScreen _partyScreen = null!;
    private SkillHotbarBindingScreen _skillBindingScreen = null!;
    private WorldMapScreen _worldMapScreen = null!;
    private BuffDebuffScreen _buffDebuffScreen = null!;
    private MerchantScreen _merchantScreen = null!;
    private WaypointScreen _waypointScreen = null!;

    public static Game Instance { get; private set; } = null!;
    
    public GameConfiguration Configuration => _config;
    public ScreenManager ScreenManager => _screenManager;
    public InputManager InputManager => _inputManager;
    public NetworkManager NetworkManager => _networkManager;
    public AudioManager AudioManager => _audioManager;
    public IsometricRenderer Renderer => _renderer;
    public Camera Camera => _camera;
    public SpriteBatch SpriteBatch => _spriteBatch;
    public CharacterManager CharacterManager => _characterManager;
    public GameState GameState => _gameState;
    public MerchantScreen MerchantScreen => _merchantScreen;
    public BuffDebuffScreen BuffDebuffScreen => _buffDebuffScreen;
    public WaypointScreen WaypointScreen => _waypointScreen;

    public Game()
    {
        Instance = this;
        _graphics = new GraphicsDeviceManager(this);
        _config = new GameConfiguration();
        _logger = new Logger();
        _characterManager = CharacterManager.Instance;
        _gameState = GameState.Login;
    }

    protected override void Initialize()
    {
        _logger.Log("Initializing game...");

        _graphics.PreferredBackBufferWidth = _config.ResolutionWidth;
        _graphics.PreferredBackBufferHeight = _config.ResolutionHeight;
        _graphics.IsFullScreen = _config.Fullscreen;
        _graphics.SynchronizeWithVerticalRetrace = _config.VSync;
        _graphics.ApplyChanges();

        TargetElapsedTime = TimeSpan.FromSeconds(1.0 / _config.TargetFPS);

        _spriteBatch = new SpriteBatch(GraphicsDevice);
        _camera = new Camera();
        _inputManager = new InputManager();
        _renderer = new IsometricRenderer(GraphicsDevice);
        _screenManager = new ScreenManager(Content, _spriteBatch);
        _networkManager = new NetworkManager();
        _audioManager = new AudioManager();

        _characterSelectionScreen = new CharacterSelectionScreen();
        _classSelectionScreen = new ClassSelectionScreen();
        _codexScreen = new CodexScreen();
        _subclassSelectionScreen = new SubclassSelectionScreen();
        _worldRenderer = WorldRenderer.Instance;
        _enemyManager = EnemyManager.Instance;
        
        _worldRenderer.Initialize();
        _enemyManager.Initialize();
        _hotbarScreen = new HotbarScreen();
        _questLogScreen = new QuestLogScreen();
        _characterScreen = new CharacterScreen();
        GameZoneManager.Instance.Initialize();
        CodexManager.Instance.Initialize();
        ItemManager.Instance.Initialize();
        GemManager.Instance.Initialize();
        QuestManager.Instance.Initialize();
        ZoneManager.Instance.Initialize();
        NPCManager.Instance.Initialize();
        ResilienceManager.Instance.Initialize();
        ZoneTransitionManager.Instance.Initialize();
        ClientPredictionManager.Instance.Initialize();
        SpriteManager.Instance.Initialize(GraphicsDevice);
        
        _hotbarScreen.Initialize(Content, _spriteBatch);
        _questLogScreen.Initialize(Content, _spriteBatch);
        _characterScreen.Initialize(Content, _spriteBatch);
        _inventoryScreen = new InventoryScreen();
        _inventoryScreen.Initialize(Content, _spriteBatch);
        _npcHud = new NPCHUD();
        _npcHud.Initialize(Content, _spriteBatch);
        _minimap = new Minimap();
        _minimap.Initialize(Content, _spriteBatch);
        _questTracker = new QuestTracker();
        _questTracker.Initialize(Content, _spriteBatch);
        _playerStatusBar = new PlayerStatusBar();
        _playerStatusBar.Initialize(Content, _spriteBatch);
        _chatScreen = new GameChatScreen();
        _chatScreen.Initialize(Content, _spriteBatch);
        _partyScreen = new GamePartyScreen();
        _partyScreen.Initialize(Content, _spriteBatch);
        _skillBindingScreen = new SkillHotbarBindingScreen();
        _skillBindingScreen.Initialize(Content, _spriteBatch);
        _worldMapScreen = new WorldMapScreen();
        _worldMapScreen.Initialize(Content, _spriteBatch);
        _buffDebuffScreen = new BuffDebuffScreen();
        _buffDebuffScreen.Initialize(Content, _spriteBatch);
        _merchantScreen = new MerchantScreen();
        _merchantScreen.Initialize(Content, _spriteBatch);
        _waypointScreen = new WaypointScreen();
        _waypointScreen.Initialize(Content, _spriteBatch);
        _screenManager.RegisterScreen("hotbar", _hotbarScreen);
        _screenManager.RegisterScreen("questlog", _questLogScreen);
        _screenManager.RegisterScreen("character", _characterScreen);
        _screenManager.RegisterScreen("inventory", _inventoryScreen);
        _screenManager.RegisterScreen("npcHud", _npcHud);
        _screenManager.RegisterScreen("minimap", _minimap);
        _screenManager.RegisterScreen("questtracker", _questTracker);
        _screenManager.RegisterScreen("playerstatus", _playerStatusBar);
        _screenManager.RegisterScreen("chat", _chatScreen);
        _screenManager.RegisterScreen("party", _partyScreen);
        _screenManager.RegisterScreen("skillbinding", _skillBindingScreen);
        _screenManager.RegisterScreen("worldmap", _worldMapScreen);
        _screenManager.RegisterScreen("buffdebuff", _buffDebuffScreen);
        _screenManager.RegisterScreen("merchant", _merchantScreen);
        _screenManager.RegisterScreen("waypoint", _waypointScreen);
        _screenManager.ShowScreen("hotbar");
        _screenManager.ShowScreen("minimap");
        _screenManager.ShowScreen("questtracker");
        _screenManager.ShowScreen("playerstatus");
        _screenManager.ShowScreen("chat");
        
        var craftingData = DataLoader.Instance.LoadData<GameData.CraftingData>("Crafting/crafting_system.json");
        var modifierData = DataLoader.Instance.LoadData<GameData.ItemModifierData>("Items/item_modifiers.json");
        if (craftingData != null && modifierData != null)
        {
            CraftingManager.Instance.Initialize(craftingData, modifierData);
        }
        
        _screenManager.RegisterScreen("characterSelection", _characterSelectionScreen);
        _screenManager.RegisterScreen("classSelection", _classSelectionScreen);
        _screenManager.RegisterScreen("codex", _codexScreen);
        _screenManager.RegisterScreen("subclassSelection", _subclassSelectionScreen);

        _screenManager.ShowModal("characterSelection");
        _characterSelectionScreen.Show();

        _logger.Log("Game initialized successfully");
        base.Initialize();
    }

    protected override void LoadContent()
    {
        _logger.Log("Loading content...");
        _characterManager.Initialize();
        _characterManager.LoadCharacters();
        base.LoadContent();
        _logger.Log("Content loaded");
    }

    protected override void Update(GameTime gameTime)
    {
        _inputManager.Update(gameTime);
        
        if (_networkManager.IsConnected)
        {
            _networkManager.Update(gameTime);
        }

        if (_gameState == GameState.Playing)
        {
            UpdatePlayingState(gameTime);
        }
        else if (_gameState == GameState.CharacterSelection)
        {
            _characterSelectionScreen?.HandleInput();
        }
        else if (_gameState == GameState.ClassSelection)
        {
            _classSelectionScreen?.HandleInput();
        }
        else if (_gameState == GameState.Login)
        {
            _characterSelectionScreen?.HandleInput();
        }

        base.Update(gameTime);
    }

    private GameZone? _currentZone = null;

    private void UpdatePlayingState(GameTime gameTime)
    {
        float deltaTime = (float)gameTime.ElapsedGameTime.TotalSeconds;

        if (_characterManager.CurrentCharacter == null) return;

        var charData = _characterManager.CurrentCharacter;
        
        if (string.IsNullOrEmpty(_currentPlayerId) || _currentPlayerId != charData.Id)
        {
            PlayerController.Instance.Initialize();
            PlayerController.Instance.SetPlayer(charData);
            _currentPlayerId = charData.Id;
        }

        _currentZone = GameZoneManager.Instance.GetZone("verdant_grove");
        if (_currentZone != null)
        {
            PlayerController.Instance.Update(deltaTime, _currentZone);
            EnemyManager.Instance.Update(deltaTime, _currentZone, PlayerController.Instance.Position, PlayerController.Instance.Level);
        }

        CombatEffects.Instance.Update(deltaTime);
        LootDropManager.Instance.Update(deltaTime);
        ResilienceManager.Instance.Update(deltaTime);
        ZoneTransitionManager.Instance.Update(deltaTime);
        ClientPredictionManager.Instance.Update(deltaTime);

        UpdatePlayerInput(deltaTime, _currentZone);
        UpdateUIFilters(deltaTime);
    }

    private void UpdateUIFilters(float deltaTime)
    {
        var keyboard = Microsoft.Xna.Framework.Input.Keyboard.GetState();
        
        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Q) && !_questLogScreen.IsVisible)
        {
            _questLogScreen.Show();
            _screenManager.ShowScreen("questlog");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Q) && _questLogScreen.IsVisible)
        {
            _questLogScreen.Hide();
            _screenManager.HideScreen("questlog");
        }
        
        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.C) && !_characterScreen.IsVisible)
        {
            _characterScreen.Show();
            _screenManager.ShowScreen("character");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.C) && _characterScreen.IsVisible)
        {
            _characterScreen.Hide();
            _screenManager.HideScreen("character");
        }
        
        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.I) && !_inventoryScreen.IsVisible)
        {
            _inventoryScreen.Show();
            _screenManager.ShowScreen("inventory");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.I) && _inventoryScreen.IsVisible)
        {
            _inventoryScreen.Hide();
            _screenManager.HideScreen("inventory");
        }
        
        _hotbarScreen.HandleInput();
        _hotbarScreen.UpdateCooldowns(deltaTime);
        _questLogScreen.Update(deltaTime);
        _inventoryScreen.HandleInput();
        _inventoryScreen.Update(deltaTime);
        _npcHud.HandleInput();
        _npcHud.Update(deltaTime);
        _minimap.HandleInput();
        _questTracker.HandleInput();
        _chatScreen.HandleInput();
        _partyScreen.HandleInput();
        _buffDebuffScreen.HandleInput();
        _buffDebuffScreen.Update(deltaTime);

        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Tab) && !_tabPressed)
        {
            _tabPressed = true;
            _worldMapScreen.Show();
            _screenManager.ShowScreen("worldmap");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.Tab))
        {
            _tabPressed = false;
        }

        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.H) && !_hPressed)
        {
            _hPressed = true;
            _skillBindingScreen.Show();
            _screenManager.ShowScreen("skillbinding");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.H))
        {
            _hPressed = false;
        }

        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.U) && !_uPressed)
        {
            _uPressed = true;
            _waypointScreen.Show();
            _screenManager.ShowScreen("waypoint");
        }
        else if (!keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.U))
        {
            _uPressed = false;
        }
    }

    private bool _tabPressed;
    private bool _hPressed;
    private bool _uPressed;

    private void UpdatePlayerInput(float deltaTime, GameZone? zone)
    {
        var playerPos = PlayerController.Instance.Position;
        var playerLevel = PlayerController.Instance.Level;

        if (Microsoft.Xna.Framework.Input.Mouse.GetState().LeftButton == Microsoft.Xna.Framework.Input.ButtonState.Pressed)
        {
            var mousePos = Microsoft.Xna.Framework.Input.Mouse.GetState();
            var screenWidth = GraphicsDevice.Viewport.Width;
            var screenHeight = GraphicsDevice.Viewport.Height;
            
            var worldX = mousePos.X + _camera.Position.X - screenWidth / 2;
            var worldY = mousePos.Y + _camera.Position.Y - screenHeight / 2;
            
            var dist = System.Math.Sqrt(System.Math.Pow(worldX - playerPos.X, 2) + System.Math.Pow(worldY - playerPos.Y, 2));
            
            if (dist > 25)
            {
                var direction = new Microsoft.Xna.Framework.Vector2(worldX - playerPos.X, worldY - playerPos.Y);
                direction.Normalize();
                
                var attackPos = playerPos + direction * 30;
                
                foreach (var enemy in EnemyManager.Instance.Enemies)
                {
                    var enemyDist = System.Math.Sqrt(System.Math.Pow(enemy.Position.X - attackPos.X, 2) + System.Math.Pow(enemy.Position.Y - attackPos.Y, 2));
                    
                    if (enemyDist < 40)
                    {
                        var damage = 10 + playerLevel * 2;
                        EnemyManager.Instance.DealDamageToEnemy(enemy.Definition.Id, damage, playerPos);
                        
                        CombatEffects.Instance.AddDamageNumber(enemy.Position, damage);
                        CombatEffects.Instance.AddHitEffect(enemy.Position);
                        
                        break;
                    }
                }
            }
        }

        var keyboard = Microsoft.Xna.Framework.Input.Keyboard.GetState();
        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.L))
        {
            ToggleCodex();
        }
        
        if (keyboard.IsKeyDown(Microsoft.Xna.Framework.Input.Keys.E))
        {
            LootDropManager.Instance.TryCollectDrop(playerPos, PlayerController.Instance.Player, 50f);
        }
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(new Color(10, 12, 18));

        _spriteBatch.Begin();
        
        if (_gameState == GameState.Login || _gameState == GameState.CharacterSelection || _gameState == GameState.ClassSelection)
        {
            _screenManager.DrawUI((float)gameTime.ElapsedGameTime.TotalSeconds);
        }
        else if (_gameState == GameState.Playing)
        {
            RenderPlayingState(gameTime);
        }
        
        _spriteBatch.End();

        base.Draw(gameTime);
    }

    private void RenderPlayingState(GameTime gameTime)
    {
        float deltaTime = (float)gameTime.ElapsedGameTime.TotalSeconds;
        
        var zone = GameZoneManager.Instance.GetZone("verdant_grove");
        
        _camera.SetPosition(PlayerController.Instance.Position);
        
        WorldRenderer.Instance.RenderZone("verdant_grove", _spriteBatch, _camera);
        
        _enemyManager.Render(_spriteBatch, _camera);
        RenderNPCs();
        
        PlayerController.Instance.Render(_spriteBatch, _camera);
        
        CombatEffects.Instance.Render(_spriteBatch, _camera);
        
        if (_codexScreen?.IsVisible == true)
        {
            _codexScreen.Draw(deltaTime);
        }
        
        _hotbarScreen.Draw(deltaTime);
        _questLogScreen.Draw(deltaTime);
        _characterScreen.Draw(deltaTime);
        _inventoryScreen.Draw(deltaTime);
        _npcHud.Draw(deltaTime);
        _minimap.Draw(deltaTime);
        _questTracker.Draw(deltaTime);
        _playerStatusBar.Draw(deltaTime);
        _chatScreen.Draw(deltaTime);
        _partyScreen.Draw(deltaTime);

        if (_skillBindingScreen.IsVisible)
            _skillBindingScreen.Draw(deltaTime);
        if (_worldMapScreen.IsVisible)
            _worldMapScreen.Draw(deltaTime);
        if (_merchantScreen.IsVisible)
            _merchantScreen.Draw(deltaTime);
        if (_waypointScreen.IsVisible)
            _waypointScreen.Draw(deltaTime);
    }

    private void RenderNPCs()
    {
        var screenWidth = GraphicsDevice.Viewport.Width;
        var screenHeight = GraphicsDevice.Viewport.Height;
        var pixel = _screenManager.PixelTexture;
        if (pixel == null) return;

        var zoneId = "verdant_grove";
        var npcsInZone = GameData.NPCManager.Instance.GetNPCsInZone(zoneId);
        var bodyFont = _screenManager.BodyFont;

        foreach (var npc in npcsInZone)
        {
            var screenX = npc.Position.X - _camera.Position.X + screenWidth / 2;
            var screenY = npc.Position.Y - _camera.Position.Y + screenHeight / 2;
            
            var heightOffset = (int)((npc.Position.X + npc.Position.Y) / 128);
            screenY += heightOffset;

            var npcColor = GetNPCColor(npc.Type);
            
            _spriteBatch.Draw(pixel, new Rectangle((int)screenX - 16, (int)screenY - 32, 32, 36), npcColor);
            
            _spriteBatch.Draw(pixel, new Rectangle((int)screenX - 10, (int)screenY - 38, 20, 20), new Color(220, 200, 160));

            if (bodyFont != null)
            {
                var nameSize = bodyFont.MeasureString(npc.Name);
                _spriteBatch.DrawString(bodyFont, npc.Name,
                    new Vector2(screenX - nameSize.X / 2, screenY + 8), Color.White);
            }

            var indicatorText = npc.Type switch
            {
                "vendor" => "[V]",
                "quest_giver" => "[Q]",
                "smith" => "[S]",
                "enchanter" => "[E]",
                "trainer" => "[T]",
                "banker" => "[B]",
                _ => "[?]"
            };
            var indicatorSize = bodyFont?.MeasureString(indicatorText) ?? Vector2.Zero;
            _spriteBatch.DrawString(bodyFont, indicatorText,
                new Vector2(screenX - indicatorSize.X / 2, screenY - 55), Color.Gold);
        }
    }

    private Color GetNPCColor(string npcType)
    {
        return npcType switch
        {
            "vendor" => new Color(100, 150, 200),
            "quest_giver" => new Color(200, 200, 100),
            "smith" => new Color(150, 100, 80),
            "enchanter" => new Color(150, 80, 180),
            "trainer" => new Color(80, 180, 80),
            "banker" => new Color(200, 180, 100),
            _ => new Color(120, 120, 120)
        };
    }

    private string _currentPlayerId = "";

    public void ChangeGameState(GameState newState)
    {
        var oldState = _gameState;
        _gameState = newState;
        _logger.Log($"Game state changed: {oldState} -> {newState}");
    }

    public void ShowLogin()
    {
        _screenManager.HideModal();
        _characterSelectionScreen?.Hide();
        _classSelectionScreen?.Hide();
        _gameState = GameState.Login;
    }

    public void ShowCharacterSelection()
    {
        _screenManager.ShowModal("characterSelection");
        _characterSelectionScreen?.Show();
        _classSelectionScreen?.Hide();
        _gameState = GameState.CharacterSelection;
    }

    public void ShowClassSelection()
    {
        _screenManager.ShowModal("classSelection");
        _classSelectionScreen?.Show();
        _characterSelectionScreen?.Hide();
        _gameState = GameState.ClassSelection;
    }

    public void ToggleCodex()
    {
        if (_codexScreen?.IsVisible == true)
        {
            _codexScreen.Hide();
            _screenManager.HideScreen("codex");
        }
        else
        {
            _screenManager.ShowScreen("codex");
            _codexScreen?.Show();
        }
    }

    public void ShowSubclassSelection()
    {
        _screenManager.ShowModal("subclassSelection");
        _subclassSelectionScreen?.Show();
    }

    public void ShowSubclassSelected()
    {
        _screenManager.HideModal();
        _subclassSelectionScreen?.Hide();
    }

    public void CloseSubclassSelection()
    {
        _screenManager.HideModal();
        _subclassSelectionScreen?.Hide();
    }

    public void SetFullscreen(bool fullscreen)
    {
        _graphics.IsFullScreen = fullscreen;
        _graphics.ApplyChanges();
    }

    public void SetResolution(int width, int height)
    {
        _graphics.PreferredBackBufferWidth = width;
        _graphics.PreferredBackBufferHeight = height;
        _graphics.ApplyChanges();
    }
}

public class Logger
{
    private readonly string _logFile;

    public Logger()
    {
        var logDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
        Directory.CreateDirectory(logDir);
        _logFile = Path.Combine(logDir, $"game_{DateTime.Now:yyyyMMdd}.log");
    }

    public void Log(string message)
    {
        var logEntry = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {message}";
        File.AppendAllText(_logFile, logEntry + Environment.NewLine);
        System.Diagnostics.Debug.WriteLine(logEntry);
    }

    public void Error(string message, Exception ex)
    {
        Log($"ERROR: {message} - {ex.Message}\n{ex.StackTrace}");
    }
}