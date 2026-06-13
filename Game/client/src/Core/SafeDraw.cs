using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System;

namespace FallenEmpire.Client.Core
{
    public static class SafeDraw
    {
        public static void DrawStringSafe(this SpriteBatch sb, SpriteFont? font, string? text, Vector2 position, Color color)
        {
            if (font == null || string.IsNullOrEmpty(text)) return;
            sb.DrawString(font, text, position, color);
        }

        public static void DrawStringSafe(this SpriteBatch sb, SpriteFont? font, string? text, Vector2 position, Color color, Vector2 scale)
        {
            if (font == null || string.IsNullOrEmpty(text)) return;
            sb.DrawString(font, text, position, color, 0, Vector2.Zero, scale, SpriteEffects.None, 0);
        }

        public static void DrawStringSafe(this SpriteBatch sb, SpriteFont? font, string? text, Vector2 position, Color color, float rotation, Vector2 origin, Vector2 scale, SpriteEffects effects, float layerDepth)
        {
            if (font == null || string.IsNullOrEmpty(text)) return;
            sb.DrawString(font, text, position, color, rotation, origin, scale, effects, layerDepth);
        }
    }
}