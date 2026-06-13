using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Graphics;
using System;

namespace FallenEmpire.Client.Core
{
    public static class SafeContentLoader
    {
        public static T? LoadSafe<T>(ContentManager content, string assetName) where T : class
        {
            try
            {
                return content.Load<T>(assetName);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[SafeContentLoader] Failed to load '{assetName}': {ex.Message}");
                return null;
            }
        }

        public static SpriteFont? LoadFontSafe(ContentManager content, string assetName)
        {
            return LoadSafe<SpriteFont>(content, assetName);
        }
    }
}