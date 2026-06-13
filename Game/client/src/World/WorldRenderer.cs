using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;
using FallenEmpire.Client.Entities;
using FallenEmpire.Client.Core;
using FallenEmpire.Client.GameData;
using FallenEmpire.Client.Rendering;
using CoreGame = FallenEmpire.Client.Core.Game;

namespace FallenEmpire.Client.World;

public class WorldRenderer
{
    private static WorldRenderer? _instance;
    public static WorldRenderer Instance => _instance ??= new WorldRenderer();

    private Dictionary<string, Tile> _tiles = new();
    private Color _ambientLight = new Color(40, 40, 50);
    private bool _initialized;

    private WorldRenderer() { }

    public void Initialize()
    {
        if (_initialized) return;
        _initialized = true;
        GenerateTiles();
    }

    private void GenerateTiles()
    {
        _tiles["grass"] = new Tile 
        { 
            Id = "grass", 
            Color = new Color(50, 150, 50),
            Walkable = true,
            Height = 0,
            Layer = "ground"
        };
        
        _tiles["dark_grass"] = new Tile 
        { 
            Id = "dark_grass", 
            Color = new Color(28, 100, 28),
            Walkable = true,
            Height = 0,
            Layer = "ground"
        };
        
        _tiles["path"] = new Tile 
        { 
            Id = "path", 
            Color = new Color(139, 119, 101),
            Walkable = true,
            Height = 0,
            Layer = "ground"
        };
        
        _tiles["water"] = new Tile 
        { 
            Id = "water", 
            Color = new Color(30, 30, 100),
            Walkable = false,
            Height = -1,
            Layer = "water"
        };
        
        _tiles["stone"] = new Tile 
        { 
            Id = "stone", 
            Color = new Color(80, 80, 80),
            Walkable = true,
            Height = 1,
            Layer = "ground"
        };
        
        _tiles["tree_base"] = new Tile 
        { 
            Id = "tree_base", 
            Color = new Color(50, 30, 20),
            Walkable = false,
            Height = 0,
            Layer = "wall"
        };
    }

    public void RenderZone(string zoneId, SpriteBatch spriteBatch, Camera camera)
    {
        var zone = GameZoneManager.Instance.GetZone(zoneId);
        if (zone == null) return;

        var screenWidth = CoreGame.Instance.GraphicsDevice.Viewport.Width;
        var screenHeight = CoreGame.Instance.GraphicsDevice.Viewport.Height;

        int viewX = (int)camera.Position.X - screenWidth / 2;
        int viewY = (int)camera.Position.Y - screenHeight / 2;
        int startCol = Math.Max(0, viewX / 64);
        int startRow = Math.Max(0, viewY / 64);
        int endCol = Math.Min(zone.Bounds.Width / 64, startCol + screenWidth / 64 + 2);
        int endRow = Math.Min(zone.Bounds.Height / 32, startRow + screenHeight / 32 + 4);

        for (int y = startRow; y < endRow; y++)
        {
            for (int x = startCol; x < endCol; x++)
            {
                var worldX = (x - y) * 32;
                var worldY = (x + y) * 16;
                var screenX = worldX - (int)camera.Position.X + screenWidth / 2;
                var screenY = worldY - (int)camera.Position.Y + screenHeight / 2;

                RenderTile(spriteBatch, x, y, screenX, screenY);
            }
        }

        RenderDecorations(spriteBatch, camera, zone, screenWidth, screenHeight);
    }

    private void RenderTile(SpriteBatch spriteBatch, int x, int y, int screenX, int screenY)
    {
        var pixel = CoreGame.Instance.ScreenManager?.PixelTexture;
        if (pixel == null) return;

        var tileId = GetTileId(x, y);
        if (_tiles.TryGetValue(tileId, out var tile))
        {
            var baseHeight = (int)((x + y) * 8);
            
            spriteBatch.Draw(pixel, new Rectangle(screenX, screenY + baseHeight, 64, 32), tile.Color);
            
            if (tile.Height != 0)
            {
                var sideColor = new Color(tile.Color.R * 7 / 10, tile.Color.G * 7 / 10, tile.Color.B * 7 / 10);
                spriteBatch.Draw(pixel, new Rectangle(screenX, screenY + baseHeight + 32, 64, -tile.Height * 4), sideColor);
                spriteBatch.Draw(pixel, new Rectangle(screenX + 64, screenY + baseHeight + 32, 2, -tile.Height * 4), sideColor);
            }
            
            if ((x + y) % 2 == 0)
            {
                var highlight = new Color(tile.Color.R + 10, tile.Color.G + 10, tile.Color.B + 10, 30);
                spriteBatch.Draw(pixel, new Rectangle(screenX, screenY + baseHeight, 64, 32), highlight);
            }
        }
    }

    private void RenderDecorations(SpriteBatch spriteBatch, Camera camera, GameZone zone, int screenWidth, int screenHeight)
    {
        var pixel = CoreGame.Instance.ScreenManager?.PixelTexture;
        if (pixel == null) return;

        if (zone.Objects != null)
        {
            foreach (var obj in zone.Objects)
            {
                var screenX = (int)obj.Position.X - (int)camera.Position.X + screenWidth / 2;
                var screenY = (int)obj.Position.Y - (int)camera.Position.Y + screenHeight / 2;
                
                var heightOffset = (int)((obj.Position.X + obj.Position.Y) * 8);
                screenY += heightOffset;
                
                var color = obj.Type == ObjectType.Shop ? Color.Cyan : (obj.Type == ObjectType.QuestGiver ? Color.Yellow : Color.LightBlue);
                
                var size = obj.Type == ObjectType.BossSpawn ? 24 : 16;
                spriteBatch.Draw(pixel, new Rectangle(screenX - size / 2, screenY - size * 2, size, size * 2), color);
                
                var nameColor = obj.Type == ObjectType.BossSpawn ? Color.Red : Color.White;
                if (CoreGame.Instance.ScreenManager?.BodyFont != null)
                {
                    var nameSize = CoreGame.Instance.ScreenManager.BodyFont.MeasureString(obj.Name);
                    spriteBatch.DrawString(CoreGame.Instance.ScreenManager.BodyFont, obj.Name, 
                        new Vector2(screenX - nameSize.X / 2, screenY + 5), nameColor);
                }
            }
        }
    }

    private string GetTileId(int x, int y)
    {
        var hash = (x * 7 + y * 13) % 10;
        
        if (hash < 3) return "grass";
        if (hash < 5) return "dark_grass";
        if (hash == 5) return "path";
        if (hash == 6) return "stone";
        
        return "grass";
    }

    public Vector2 GetWalkablePosition(GameZone zone, Vector2 targetPos)
    {
        var tileX = (int)(targetPos.X / 64 + 0.5f);
        var tileY = (int)(targetPos.Y / 32 + 0.5f);
        
        tileX = Math.Max(0, Math.Min(zone.Bounds.Width / 64 - 1, tileX));
        tileY = Math.Max(0, Math.Min(zone.Bounds.Height / 32 - 1, tileY));
        
        var tileId = GetTileId(tileX, tileY);
        if (_tiles.TryGetValue(tileId, out var tile) && tile.Walkable)
        {
            return new Vector2(tileX * 64 + 32, tileY * 32 + 16);
        }
        
        return targetPos;
    }
}

public class Tile
{
    public string Id { get; set; } = "";
    public Color Color { get; set; } = Color.Gray;
    public bool Walkable { get; set; } = true;
    public int Height { get; set; } = 0;
    public string Layer { get; set; } = "ground";
}