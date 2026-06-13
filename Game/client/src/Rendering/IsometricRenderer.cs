using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System.Collections.Generic;

namespace FallenEmpire.Client.Rendering;

public class IsometricRenderer
{
    private GraphicsDevice _graphicsDevice;
    private SpriteBatcher _batcher;
    private List<LightSource> _lights;
    private RenderTarget2D _sceneTarget;
    private RenderTarget2D _lightTarget;
    
    public const float TILE_WIDTH = 64f;
    public const float TILE_HEIGHT = 32f;
    public const float DEPTH_SCALE = 0.5f;

    public IsometricRenderer(GraphicsDevice graphicsDevice)
    {
        _graphicsDevice = graphicsDevice;
        _batcher = new SpriteBatcher(graphicsDevice);
        _lights = new List<LightSource>();
        
        int width = graphicsDevice.Viewport.Width;
        int height = graphicsDevice.Viewport.Height;
        
        _sceneTarget = new RenderTarget2D(graphicsDevice, width, height);
        _lightTarget = new RenderTarget2D(graphicsDevice, width, height);
    }

    public void Begin(SpriteBatch spriteBatch, Camera camera)
    {
        spriteBatch.Begin(
            SpriteSortMode.BackToFront,
            BlendState.AlphaBlend,
            SamplerState.LinearClamp,
            DepthStencilState.Default,
            RasterizerState.CullNone,
            null,
            Matrix.CreateTranslation(-camera.Position.X, -camera.Position.Y, 0)
        );
    }

    public void End(SpriteBatch spriteBatch)
    {
        spriteBatch.End();
    }

    public Vector2 WorldToScreen(Vector2 worldPos)
    {
        return new Vector2(
            (worldPos.X - worldPos.Y) * (TILE_WIDTH / 2),
            (worldPos.X + worldPos.Y) * (TILE_HEIGHT / 2)
        );
    }

    public Vector2 ScreenToWorld(Vector2 screenPos)
    {
        float halfWidth = TILE_WIDTH / 2;
        float halfHeight = TILE_HEIGHT / 2;
        
        float x = (screenPos.X / halfWidth + screenPos.Y / halfHeight) / 2;
        float y = (screenPos.Y / halfHeight - screenPos.X / halfWidth) / 2;
        
        return new Vector2(x, y);
    }

    public void RenderTile(SpriteBatch spriteBatch, Texture2D texture, Vector2 worldPos, int depth, Color? tint = null)
    {
        Vector2 screenPos = WorldToScreen(worldPos);
        float sortDepth = CalculateDepth(worldPos, depth);
        
        spriteBatch.Draw(
            texture,
            screenPos,
            null,
            tint ?? Color.White,
            0f,
            new Vector2(texture.Width / 2f, texture.Height),
            1f,
            SpriteEffects.None,
            sortDepth
        );
    }

    public void RenderEntity(SpriteBatch spriteBatch, Entity entity)
    {
        if (!entity.IsVisible) return;
        
        Vector2 screenPos = WorldToScreen(entity.Position);
        
        spriteBatch.Draw(
            null,
            screenPos,
            null,
            entity.Tint,
            entity.Rotation,
            Vector2.Zero,
            entity.Scale,
            SpriteEffects.None,
            CalculateDepth(entity.Position, entity.Depth)
        );
    }

    public void SortByDepth(List<Entity> entities)
    {
        entities.Sort((a, b) =>
        {
            float depthA = CalculateDepth(a.Position, a.Depth);
            float depthB = CalculateDepth(b.Position, b.Depth);
            return depthA.CompareTo(depthB);
        });
    }

    private float CalculateDepth(Vector2 position, int baseDepth)
    {
        float baseDepthValue = baseDepth * 0.0001f;
        return Math.Clamp(1f - (position.X + position.Y) * 0.00001f - baseDepthValue, 0f, 1f);
    }

    public void AddLight(LightSource light)
    {
        _lights.Add(light);
    }

    public void RemoveLight(LightSource light)
    {
        _lights.Remove(light);
    }

    public void ClearLights()
    {
        _lights.Clear();
    }

    public void ApplyLighting(SpriteBatch spriteBatch, Texture2D scene, Texture2D lighting)
    {
        spriteBatch.Begin();
        spriteBatch.Draw(scene, Vector2.Zero, Color.White);
        spriteBatch.End();
    }

    public void Resize(int width, int height)
    {
        _sceneTarget = new RenderTarget2D(_graphicsDevice, width, height);
        _lightTarget = new RenderTarget2D(_graphicsDevice, width, height);
    }
}

public class LightSource
{
    public Vector2 Position { get; set; }
    public Color Color { get; set; } = Color.White;
    public float Intensity { get; set; } = 1.0f;
    public float Radius { get; set; } = 200f;
    public LightType Type { get; set; } = LightType.Point;

    public enum LightType
    {
        Point,
        Directional,
        Spot
    }
}

public class SpriteBatcher
{
    private GraphicsDevice _graphicsDevice;
    private List<SpriteBatchItem> _items;
    private const int MaxBatchSize = 2048;

    public SpriteBatcher(GraphicsDevice graphicsDevice)
    {
        _graphicsDevice = graphicsDevice;
        _items = new List<SpriteBatchItem>();
    }

    public void AddItem(SpriteBatchItem item)
    {
        _items.Add(item);
    }

    public void Clear()
    {
        _items.Clear();
    }

    public void Render(SpriteBatch spriteBatch)
    {
        _items.Sort((a, b) => a.Depth.CompareTo(b.Depth));
        
        foreach (var item in _items)
        {
            spriteBatch.Draw(
                item.Texture,
                item.Position,
                item.SourceRectangle,
                item.Color,
                item.Rotation,
                item.Origin,
                item.Scale,
                item.Effects,
                item.Depth
            );
        }
    }
}

public struct SpriteBatchItem
{
    public Texture2D Texture;
    public Vector2 Position;
    public Rectangle? SourceRectangle;
    public Color Color;
    public float Rotation;
    public Vector2 Origin;
    public float Scale;
    public SpriteEffects Effects;
    public float Depth;
}