using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.Content;

public class AssetManager
{
    private static AssetManager? _instance;
    public static AssetManager Instance => _instance ??= new AssetManager();

    private readonly Dictionary<string, Texture2D> _textures = new();
    private readonly Dictionary<string, SpriteFont> _fonts = new();
    private readonly Dictionary<string, AnimationData> _animations = new();
    private readonly Dictionary<string, SpriteSheetData> _spriteSheets = new();
    private readonly Dictionary<string, TileSetData> _tileSets = new();

    private GraphicsDevice? _graphicsDevice;
    private bool _initialized;

    public GraphicsDevice? GraphicsDevice => _graphicsDevice;
    public IReadOnlyDictionary<string, Texture2D> Textures => _textures;
    public IReadOnlyDictionary<string, SpriteFont> Fonts => _fonts;
    public IReadOnlyDictionary<string, AnimationData> Animations => _animations;
    public IReadOnlyDictionary<string, SpriteSheetData> SpriteSheets => _spriteSheets;
    public IReadOnlyDictionary<string, TileSetData> TileSets => _tileSets;

    public void Initialize(GraphicsDevice graphicsDevice)
    {
        if (_initialized) return;
        _graphicsDevice = graphicsDevice;
        GeneratePlaceholderAssets();
        _initialized = true;
    }

    private void GeneratePlaceholderAssets()
    {
        if (_graphicsDevice == null) return;

        GenerateUIAssets();
        GenerateParticleAssets();
        GenerateEnvironmentAssets();
    }

    private void GenerateUIAssets()
    {
        if (_graphicsDevice == null) return;

        _textures["ui_panel"] = CreateUIPanel(400, 300);
        _textures["ui_button"] = CreateUIButton(120, 30);
        _textures["ui_slot"] = CreateSlot(50, 50);
        _textures["ui_health_bar"] = CreateBar(200, 20, Color.Red);
        _textures["ui_mana_bar"] = CreateBar(200, 20, Color.Blue);
    }

    private void GenerateParticleAssets()
    {
        if (_graphicsDevice == null) return;

        _textures["particle_circle"] = CreateCircle(32, Color.White);
        _textures["particle_sparkle"] = CreateSparkle(16);
    }

    private void GenerateEnvironmentAssets()
    {
        if (_graphicsDevice == null) return;

        _textures["environment_tree"] = CreateSimpleTree(64, 128);
        _textures["environment_rock"] = CreateSimpleRock(48, 48);
        _textures["environment_chest"] = CreateSimpleChest(48, 48);
    }

    private Texture2D CreateUIPanel(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int i = 0; i < data.Length; i++) data[i] = new Color(40, 40, 40, 200);
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateUIButton(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                bool isBorder = x < 2 || x >= width - 2 || y < 2 || y >= height - 2;
                data[i] = isBorder ? new Color(100, 80, 50) : new Color(60, 45, 25);
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateSlot(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                bool isBorder = x == 0 || x == width - 1 || y == 0 || y == height - 1;
                data[i] = isBorder ? new Color(80, 80, 80) : new Color(30, 30, 30);
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateBar(int width, int height, Color color)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                bool isBorder = y == 0 || y == height - 1 || x == 0 || x == width - 1;
                data[i] = isBorder ? Color.Black : color;
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateCircle(int size, Color color)
    {
        var texture = new Texture2D(_graphicsDevice!, size, size);
        var data = new Color[size * size];
        var center = size / 2f;
        var radius = size / 2f - 2;

        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                int i = y * size + x;
                var dist = Math.Sqrt((x - center) * (x - center) + (y - center) * (y - center));
                data[i] = dist < radius ? color : Color.Transparent;
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateSparkle(int size)
    {
        var texture = new Texture2D(_graphicsDevice!, size, size);
        var data = new Color[size * size];
        var center = size / 2f;

        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                int i = y * size + x;
                var dx = Math.Abs(x - center) / center;
                var dy = Math.Abs(y - center) / center;
                data[i] = dx + dy < 0.8 ? Color.White : Color.Transparent;
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateSimpleTree(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        var trunkX = width / 2 - width / 8;

        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                bool isTrunk = x >= trunkX && x < trunkX + width / 4 && y > height * 0.6f;
                bool isCanopy = y <= height * 0.6f && Math.Abs(x - width / 2f) < (height * 0.6f - y) * 0.8f;

                if (isCanopy) data[i] = new Color(34, 139, 34);
                else if (isTrunk) data[i] = new Color(101, 67, 33);
                else data[i] = Color.Transparent;
            }
        }
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateSimpleRock(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int i = 0; i < data.Length; i++) data[i] = new Color(100, 100, 100);
        texture.SetData(data);
        return texture;
    }

    private Texture2D CreateSimpleChest(int width, int height)
    {
        var texture = new Texture2D(_graphicsDevice!, width, height);
        var data = new Color[width * height];
        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                data[i] = new Color(139, 69, 19);
            }
        }
        texture.SetData(data);
        return texture;
    }

    public Texture2D? GetTexture(string name)
    {
        return _textures.TryGetValue(name, out var texture) ? texture : null;
    }

    public SpriteFont? GetFont(string name)
    {
        return _fonts.TryGetValue(name, out var font) ? font : null;
    }

    public AnimationData? GetAnimation(string name)
    {
        return _animations.TryGetValue(name, out var anim) ? anim : null;
    }

    public object? GetVideo(string name) => null;

    public SpriteSheetData? GetSpriteSheet(string name)
    {
        return _spriteSheets.TryGetValue(name, out var sheet) ? sheet : null;
    }

    public TileSetData? GetTileSet(string name)
    {
        return _tileSets.TryGetValue(name, out var tileset) ? tileset : null;
    }

    public void AddTexture(string name, Texture2D texture) => _textures[name] = texture;
    public void AddFont(string name, SpriteFont font) => _fonts[name] = font;
    public void AddAnimation(string name, AnimationData animation) => _animations[name] = animation;
    public void AddVideo(string name, object video) { }
    public void AddSpriteSheet(string name, SpriteSheetData spriteSheet) => _spriteSheets[name] = spriteSheet;
    public void AddTileSet(string name, TileSetData tileSet) => _tileSets[name] = tileSet;
}

public class AnimationData
{
    public string Name { get; set; } = "";
    public int[] Frames { get; set; } = Array.Empty<int>();
    public float Speed { get; set; } = 10f;
    public bool Loop { get; set; } = true;
}

public class SpriteSheetData
{
    public string Name { get; set; } = "";
    public int FrameWidth { get; set; } = 64;
    public int FrameHeight { get; set; } = 64;
    public Dictionary<string, AnimationData> Animations { get; set; } = new();
}

public class TileSetData
{
    public string Name { get; set; } = "";
    public int TileWidth { get; set; } = 64;
    public int TileHeight { get; set; } = 64;
    public int Columns { get; set; } = 8;
    public int Rows { get; set; } = 8;
}
