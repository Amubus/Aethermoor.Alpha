using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.Rendering;

public class Camera
{
    private Vector2 _position;
    private Vector2 _targetPosition;
    private float _zoom;
    private float _rotation;
    private float _followSpeed;
    private Entity? _followTarget;

    public Vector2 Position => _position;
    public float Zoom => _zoom;
    public float Rotation => _rotation;
    public Rectangle Viewport { get; set; }

    public Camera()
    {
        _position = Vector2.Zero;
        _targetPosition = Vector2.Zero;
        _zoom = 1.0f;
        _rotation = 0f;
        _followSpeed = 5.0f;
    }

    public void Update(float deltaTime)
    {
        if (_followTarget != null)
        {
            _targetPosition = _followTarget.Position;
        }

        if (_position != _targetPosition)
        {
            Vector2 direction = _targetPosition - _position;
            float distance = direction.Length();
            
            if (distance > 1)
            {
                direction.Normalize();
                _position += direction * _followSpeed * deltaTime * 60;
            }
            else
            {
                _position = _targetPosition;
            }
        }
    }

    public void Follow(Entity entity)
    {
        _followTarget = entity;
    }

    public void StopFollow()
    {
        _followTarget = null;
    }

    public void Move(Vector2 offset)
    {
        _position += offset;
        _targetPosition = _position;
    }

    public void SetPosition(Vector2 position)
    {
        _position = position;
        _targetPosition = position;
    }

    public void ZoomIn(float amount = 0.1f)
    {
        _zoom = Math.Clamp(_zoom + amount, 0.5f, 3.0f);
    }

    public void ZoomOut(float amount = 0.1f)
    {
        _zoom = Math.Clamp(_zoom - amount, 0.5f, 3.0f);
    }

    public Vector2 WorldToScreen(Vector2 worldPosition)
    {
        Vector2 offset = worldPosition - _position;
        return new Vector2(
            (offset.X - offset.Y) * 0.5f * _zoom,
            (offset.X + offset.Y) * 0.25f * _zoom
        );
    }

    public Vector2 ScreenToWorld(Vector2 screenPosition)
    {
        Vector2 centered = new Vector2(
            screenPosition.X / (_zoom * 0.5f),
            screenPosition.Y / (_zoom * 0.25f)
        );
        return new Vector2(
            centered.X + centered.Y + _position.X,
            centered.Y - centered.X + _position.Y
        );
    }
}

public abstract class Entity
{
    public Vector2 Position { get; set; }
    public Vector2 Velocity { get; set; }
    public float Rotation { get; set; }
    public float Scale { get; set; } = 1.0f;
    public bool IsVisible { get; set; } = true;
    public int Depth { get; set; }
    public string SpriteName { get; set; } = "";
    public Color Tint { get; set; } = Color.White;
    public Rectangle BoundingBox { get; set; }

    public abstract void Update(float deltaTime);
    public abstract void Draw(SpriteBatch spriteBatch, Camera camera);
}