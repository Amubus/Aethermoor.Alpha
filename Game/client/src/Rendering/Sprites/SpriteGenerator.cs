using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FallenEmpire.Client.Rendering.Sprites
{
    public class SpriteGenerator
    {
        private static SpriteGenerator? _instance;
        public static SpriteGenerator Instance => _instance ??= new SpriteGenerator();

        private readonly Dictionary<string, Texture2D> _sprites = new();
        private GraphicsDevice? _graphicsDevice;

        public void Initialize(GraphicsDevice graphicsDevice)
        {
            _graphicsDevice = graphicsDevice;
            GenerateAllSprites();
            Console.WriteLine($"[SpriteGenerator] Generated {_sprites.Count} placeholder sprites");
        }

        public Texture2D? GetSprite(string name) => _sprites.TryGetValue(name, out var sprite) ? sprite : null;

        private Texture2D CreateTexture(int width, int height, Color baseColor, Action<Texture2D, Color>? customDraw = null)
        {
            if (_graphicsDevice == null) throw new InvalidOperationException("GraphicsDevice not initialized");

            var texture = new Texture2D(_graphicsDevice, width, height);
            var data = new Color[width * height];

            for (int y = 0; y < height; y++)
            {
                for (int x = 0; x < width; x++)
                {
                    int index = y * width + x;
                    float edgeDist = Math.Min(Math.Min(x, width - x - 1), Math.Min(y, height - y - 1));
                    float edgeFactor = Math.Min(1, edgeDist / 3f);
                    data[index] = Color.Lerp(baseColor * 0.7f, baseColor, edgeFactor);
                }
            }

            customDraw?.Invoke(texture, baseColor);
            texture.SetData(data);
            return texture;
        }

        private void GenerateAllSprites()
        {
            if (_graphicsDevice == null) return;

            GenerateClassSprites();
            GenerateFactionMinionSprites();
            GenerateEnemySprites();
            GenerateNPCSprites();
            GenerateItemSprites();
            GenerateTileSprites();
            GenerateEffectSprites();
        }

        private void GenerateClassSprites()
        {
            _sprites["class_warrior"] = CreateWarriorSprite();
            _sprites["class_mage"] = CreateMageSprite();
            _sprites["class_ranger"] = CreateRangerSprite();
            _sprites["class_cleric"] = CreateClericSprite();
            _sprites["player_idle"] = CreatePlayerIdleSprite();
            _sprites["player_walk"] = CreatePlayerWalkSprite();
            _sprites["player_attack"] = CreatePlayerAttackSprite();
        }

        private Texture2D CreateWarriorSprite()
        {
            var tex = CreateTexture(32, 48, new Color(139, 69, 19));
            
            using var sb = new SpriteBatch(_graphicsDevice!);
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 8; y < 20; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(255, 200, 150);

            for (int y = 20; y < 38; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(100, 100, 120);

            for (int y = 20; y < 28; y++)
            {
                data[y * 32 + 4] = new Color(180, 180, 200);
                data[y * 32 + 5] = new Color(180, 180, 200);
                data[y * 32 + 26] = new Color(180, 180, 200);
                data[y * 32 + 27] = new Color(180, 180, 200);
            }

            for (int y = 38; y < 46; y++)
                for (int x = 10; x < 14; x++)
                    data[y * 32 + x] = new Color(60, 40, 20);
            for (int y = 38; y < 46; y++)
                for (int x = 18; x < 22; x++)
                    data[y * 32 + x] = new Color(60, 40, 20);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateMageSprite()
        {
            var tex = CreateTexture(32, 48, new Color(75, 0, 130));
            
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 6; y < 18; y++)
                for (int x = 12; x < 20; x++)
                    data[y * 32 + x] = new Color(220, 200, 180);

            for (int y = 18; y < 36; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(75, 0, 130);

            for (int y = 36; y < 44; y++)
                for (int x = 12; x < 20; x++)
                    data[y * 32 + x] = new Color(50, 0, 80);

            for (int y = 0; y < 8; y++)
                for (int x = 8; x < 24; x++)
                {
                    float center = 16;
                    float dist = Math.Abs(x - center);
                    if (dist < 8 - y * 0.5f)
                        data[y * 32 + x] = new Color(100, 100, 255);
                }

            for (int y = 12; y < 16; y++)
            {
                data[y * 32 + 2] = new Color(200, 150, 50);
                data[y * 32 + 3] = new Color(200, 150, 50);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateRangerSprite()
        {
            var tex = CreateTexture(32, 48, new Color(34, 139, 34));
            
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 8; y < 20; y++)
                for (int x = 12; x < 20; x++)
                    data[y * 32 + x] = new Color(210, 180, 140);

            for (int y = 20; y < 36; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(34, 139, 34);

            for (int y = 36; y < 44; y++)
                for (int x = 11; x < 21; x++)
                    data[y * 32 + x] = new Color(20, 80, 20);

            for (int y = 22; y < 36; y++)
            {
                data[y * 32 + 24] = new Color(139, 90, 43);
                data[y * 32 + 25] = new Color(139, 90, 43);
            }

            for (int y = 14; y < 18; y++)
            {
                data[y * 32 + 24] = new Color(100, 100, 100);
                data[y * 32 + 25] = new Color(100, 100, 100);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateClericSprite()
        {
            var tex = CreateTexture(32, 48, new Color(255, 215, 0));
            
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 10; y < 20; y++)
                for (int x = 11; x < 21; x++)
                    data[y * 32 + x] = new Color(255, 228, 196);

            for (int y = 20; y < 38; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(245, 245, 245);

            for (int y = 38; y < 46; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(200, 200, 200);

            for (int y = 4; y < 10; y++)
                for (int x = 12; x < 20; x++)
                    data[y * 32 + x] = new Color(255, 215, 0);

            for (int y = 0; y < 6; y++)
                for (int x = 10; x < 22; x++)
                {
                    float center = 16;
                    float dist = Math.Abs(x - center);
                    if (dist < 6 - y)
                        data[y * 32 + x] = new Color(255, 215, 0);
                }

            for (int y = 20; y < 24; y++)
            {
                data[y * 32 + 14] = new Color(255, 200, 0);
                data[y * 32 + 15] = new Color(255, 200, 0);
                data[y * 32 + 16] = new Color(255, 200, 0);
                data[y * 32 + 17] = new Color(255, 200, 0);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreatePlayerIdleSprite() => CreateTexture(32, 48, new Color(100, 100, 150));
        private Texture2D CreatePlayerWalkSprite() => CreateTexture(32, 48, new Color(100, 150, 100));
        private Texture2D CreatePlayerAttackSprite() => CreateTexture(32, 48, new Color(150, 100, 100));

        private void GenerateFactionMinionSprites()
        {
            _sprites["minion_celestial"] = CreateCelestialMinionSprite();
            _sprites["minion_shadow"] = CreateShadowMinionSprite();
            _sprites["minion_verdant"] = CreateVerdantMinionSprite();
            _sprites["minion_infernal"] = CreateInfernalMinionSprite();
            _sprites["minion_frost"] = CreateFrostMinionSprite();
            _sprites["minion_void"] = CreateVoidMinionSprite();
        }

        private Texture2D CreateCelestialMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(255, 255, 200));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 4; y < 12; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(255, 255, 220);

            for (int y = 12; y < 20; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(200, 200, 255);

            for (int y = 0; y < 6; y++)
            {
                int wingsY = 6 - y;
                for (int x = 0; x < 8; x++)
                    if (y < 4) data[y * 24 + x] = new Color(255, 255, 200);
                for (int x = 16; x < 24; x++)
                    if (y < 4) data[y * 24 + x] = new Color(255, 255, 200);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateShadowMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(50, 0, 50));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 6; y < 14; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(80, 0, 80);

            for (int y = 14; y < 22; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(30, 0, 30);

            for (int y = 8; y < 12; y++)
            {
                data[y * 24 + 4] = new Color(200, 0, 200);
                data[y * 24 + 5] = new Color(200, 0, 200);
                data[y * 24 + 18] = new Color(200, 0, 200);
                data[y * 24 + 19] = new Color(200, 0, 200);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateVerdantMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(50, 150, 50));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 8; y < 16; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(100, 200, 100);

            for (int y = 16; y < 22; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(30, 100, 30);

            for (int y = 2; y < 8; y++)
                for (int x = 6; x < 18; x++)
                    if ((x + y) % 2 == 0)
                        data[y * 24 + x] = new Color(150, 255, 150);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateInfernalMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(200, 50, 0));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 6; y < 14; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(255, 100, 50);

            for (int y = 14; y < 20; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(150, 30, 0);

            for (int y = 0; y < 6; y++)
            {
                int flame = 6 - y;
                for (int x = 8; x < 12; x++)
                    if (y < flame)
                        data[y * 24 + x] = new Color(255, 200, 50);
                for (int x = 12; x < 16; x++)
                    if (y < flame - 1)
                        data[y * 24 + x] = new Color(255, 200, 50);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateFrostMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(150, 200, 255));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 6; y < 14; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(200, 230, 255);

            for (int y = 14; y < 20; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(100, 150, 200);

            for (int i = 0; i < 24; i++)
            {
                data[i] = new Color(200, 240, 255, 200);
                data[24 * 12 + i] = new Color(200, 240, 255, 200);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateVoidMinionSprite()
        {
            var tex = CreateTexture(24, 24, new Color(20, 0, 40));
            var data = new Color[24 * 24];
            tex.GetData(data);

            for (int y = 6; y < 14; y++)
                for (int x = 8; x < 16; x++)
                    data[y * 24 + x] = new Color(40, 0, 60);

            for (int y = 14; y < 20; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(10, 0, 20);

            for (int y = 8; y < 12; y++)
                for (int x = 10; x < 14; x++)
                    data[y * 24 + x] = new Color(200, 0, 200);

            tex.SetData(data);
            return tex;
        }

        private void GenerateEnemySprites()
        {
            _sprites["enemy_cave_rat"] = CreateCaveRatSprite();
            _sprites["enemy_venom_spider"] = CreateVenomSpiderSprite();
            _sprites["enemy_dire_wolf"] = CreateDireWolfSprite();
            _sprites["enemy_forest_troll"] = CreateForestTrollSprite();
            _sprites["enemy_bone_skeleton"] = CreateBoneSkeletonSprite();
            _sprites["enemy_lich"] = CreateLichSprite();
            _sprites["enemy_frost_giant"] = CreateFrostGiantSprite();
            _sprites["enemy_fire_elemental"] = CreateFireElementalSprite();
            _sprites["enemy_boss_ruins"] = CreateRuinsBossSprite();
        }

        private Texture2D CreateCaveRatSprite()
        {
            var tex = CreateTexture(20, 12, new Color(80, 60, 40));
            var data = new Color[20 * 12];
            tex.GetData(data);

            for (int y = 2; y < 10; y++)
                for (int x = 4; x < 18; x++)
                    data[y * 20 + x] = new Color(100, 80, 60);

            for (int y = 3; y < 7; y++)
            {
                data[y * 20 + 2] = new Color(200, 100, 100);
                data[y * 20 + 3] = new Color(200, 100, 100);
            }

            for (int y = 4; y < 8; y++)
            {
                data[y * 20 + 16] = new Color(150, 100, 80);
                data[y * 20 + 17] = new Color(150, 100, 80);
            }

            for (int y = 0; y < 3; y++)
            {
                data[y * 20 + 5] = new Color(100, 80, 60);
                data[y * 20 + 6] = new Color(100, 80, 60);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateVenomSpiderSprite()
        {
            var tex = CreateTexture(28, 20, new Color(50, 80, 50));
            var data = new Color[28 * 20];
            tex.GetData(data);

            for (int y = 6; y < 14; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(80, 120, 80);

            for (int y = 4; y < 8; y++)
                for (int x = 10; x < 18; x++)
                    data[y * 28 + x] = new Color(100, 150, 100);

            for (int y = 6; y < 14; y++)
            {
                data[y * 28 + 4] = new Color(60, 100, 60);
                data[y * 28 + 23] = new Color(60, 100, 60);
                data[y * 28 + 2] = new Color(50, 80, 50);
                data[y * 28 + 25] = new Color(50, 80, 50);
            }

            for (int y = 10; y < 14; y++)
            {
                data[y * 28 + 10] = new Color(150, 50, 150);
                data[y * 28 + 11] = new Color(150, 50, 150);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateDireWolfSprite()
        {
            var tex = CreateTexture(40, 28, new Color(80, 80, 90));
            var data = new Color[40 * 28];
            tex.GetData(data);

            for (int y = 8; y < 20; y++)
                for (int x = 8; x < 36; x++)
                    data[y * 40 + x] = new Color(100, 100, 110);

            for (int y = 4; y < 12; y++)
                for (int x = 24; x < 36; x++)
                    data[y * 40 + x] = new Color(110, 110, 120);

            for (int y = 6; y < 10; y++)
            {
                data[y * 40 + 28] = new Color(230, 230, 250);
                data[y * 40 + 29] = new Color(230, 230, 250);
            }

            for (int y = 20; y < 26; y++)
            {
                data[y * 40 + 10] = new Color(60, 60, 70);
                data[y * 40 + 11] = new Color(60, 60, 70);
                data[y * 40 + 28] = new Color(60, 60, 70);
                data[y * 40 + 29] = new Color(60, 60, 70);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateForestTrollSprite()
        {
            var tex = CreateTexture(36, 44, new Color(70, 100, 70));
            var data = new Color[36 * 44];
            tex.GetData(data);

            for (int y = 6; y < 18; y++)
                for (int x = 10; x < 26; x++)
                    data[y * 36 + x] = new Color(150, 180, 150);

            for (int y = 18; y < 38; y++)
                for (int x = 6; x < 30; x++)
                    data[y * 36 + x] = new Color(70, 100, 70);

            for (int y = 38; y < 42; y++)
                for (int x = 8; x < 14; x++)
                    data[y * 36 + x] = new Color(50, 40, 30);
            for (int y = 38; y < 42; y++)
                for (int x = 22; x < 28; x++)
                    data[y * 36 + x] = new Color(50, 40, 30);

            for (int y = 2; y < 8; y++)
            {
                data[y * 36 + 8] = new Color(70, 100, 70);
                data[y * 36 + 27] = new Color(70, 100, 70);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateBoneSkeletonSprite()
        {
            var tex = CreateTexture(28, 44, new Color(220, 220, 210));
            var data = new Color[28 * 44];
            tex.GetData(data);

            for (int y = 4; y < 12; y++)
                for (int x = 10; x < 18; x++)
                    data[y * 28 + x] = new Color(240, 240, 230);

            for (int y = 12; y < 32; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(220, 220, 210);

            for (int y = 32; y < 42; y++)
            {
                data[y * 28 + 10] = new Color(220, 220, 210);
                data[y * 28 + 17] = new Color(220, 220, 210);
            }

            for (int y = 4; y < 8; y++)
            {
                data[y * 28 + 6] = new Color(200, 200, 190);
                data[y * 28 + 21] = new Color(200, 200, 190);
            }

            for (int y = 8; y < 12; y++)
            {
                data[y * 28 + 4] = new Color(40, 40, 40);
                data[y * 28 + 5] = new Color(40, 40, 40);
                data[y * 28 + 22] = new Color(40, 40, 40);
                data[y * 28 + 23] = new Color(40, 40, 40);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateLichSprite()
        {
            var tex = CreateTexture(32, 48, new Color(40, 40, 60));
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(200, 200, 220);

            for (int y = 14; y < 36; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(40, 40, 60);

            for (int y = 36; y < 44; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(30, 30, 50);

            for (int y = 0; y < 6; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(60, 60, 80);

            for (int y = 8; y < 12; y++)
            {
                data[y * 32 + 12] = new Color(100, 200, 255);
                data[y * 32 + 19] = new Color(100, 200, 255);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateFrostGiantSprite()
        {
            var tex = CreateTexture(56, 72, new Color(150, 180, 220));
            var data = new Color[56 * 72];
            tex.GetData(data);

            for (int y = 8; y < 24; y++)
                for (int x = 18; x < 38; x++)
                    data[y * 56 + x] = new Color(220, 230, 250);

            for (int y = 24; y < 56; y++)
                for (int x = 12; x < 44; x++)
                    data[y * 56 + x] = new Color(150, 180, 220);

            for (int y = 56; y < 68; y++)
            {
                for (int x = 14; x < 24; x++)
                    data[y * 56 + x] = new Color(100, 130, 170);
                for (int x = 32; x < 42; x++)
                    data[y * 56 + x] = new Color(100, 130, 170);
            }

            for (int y = 0; y < 10; y++)
            {
                int hornLen = 8 - y;
                for (int i = 0; i < hornLen; i++)
                {
                    data[y * 56 + 14 - i] = new Color(200, 220, 255);
                    data[y * 56 + 41 + i] = new Color(200, 220, 255);
                }
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateFireElementalSprite()
        {
            var tex = CreateTexture(40, 48, new Color(200, 80, 20));
            var data = new Color[40 * 48];
            tex.GetData(data);

            for (int y = 10; y < 30; y++)
                for (int x = 12; x < 28; x++)
                    data[y * 40 + x] = new Color(255, 120, 30);

            for (int y = 30; y < 40; y++)
                for (int x = 10; x < 30; x++)
                    data[y * 40 + x] = new Color(200, 80, 20);

            for (int y = 0; y < 12; y++)
            {
                int flameW = Math.Max(4, 12 - y * 2);
                int startX = 20 - flameW / 2;
                for (int x = startX; x < startX + flameW && x < 40; x++)
                    if (y < 10 - x / 4)
                        data[y * 40 + x] = new Color(255, 200, 50);
            }

            for (int y = 6; y < 14; y++)
            {
                data[y * 40 + 6] = new Color(255, 100, 20);
                data[y * 40 + 33] = new Color(255, 100, 20);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateRuinsBossSprite()
        {
            var tex = CreateTexture(64, 80, new Color(80, 80, 100));
            var data = new Color[64 * 80];
            tex.GetData(data);

            for (int y = 8; y < 28; y++)
                for (int x = 20; x < 44; x++)
                    data[y * 64 + x] = new Color(180, 180, 200);

            for (int y = 28; y < 64; y++)
                for (int x = 12; x < 52; x++)
                    data[y * 64 + x] = new Color(80, 80, 100);

            for (int y = 64; y < 76; y++)
            {
                for (int x = 16; x < 28; x++)
                    data[y * 64 + x] = new Color(50, 50, 70);
                for (int x = 36; x < 48; x++)
                    data[y * 64 + x] = new Color(50, 50, 70);
            }

            for (int y = 0; y < 10; y++)
                for (int x = 16; x < 48; x++)
                    data[y * 64 + x] = new Color(60, 60, 80);

            for (int y = 4; y < 12; y++)
            {
                for (int i = 0; i < 6 - y / 2; i++)
                {
                    data[y * 64 + 16 - i] = new Color(150, 100, 50);
                    data[y * 64 + 47 + i] = new Color(150, 100, 50);
                }
            }

            for (int y = 12; y < 20; y++)
            {
                data[y * 64 + 24] = new Color(255, 50, 50);
                data[y * 64 + 25] = new Color(255, 50, 50);
                data[y * 64 + 38] = new Color(255, 50, 50);
                data[y * 64 + 39] = new Color(255, 50, 50);
            }

            tex.SetData(data);
            return tex;
        }

        private void GenerateNPCSprites()
        {
            _sprites["npc_vendor"] = CreateVendorNPCSprite();
            _sprites["npc_quest"] = CreateQuestNPCSprite();
            _sprites["npc_smith"] = CreateSmithNPCSprite();
            _sprites["npc_enchanter"] = CreateEnchanterNPCSprite();
            _sprites["npc_trainer"] = CreateTrainerNPCSprite();
            _sprites["npc_guard"] = CreateGuardNPCSprite();
        }

        private Texture2D CreateVendorNPCSprite()
        {
            var tex = CreateTexture(28, 40, new Color(139, 90, 43));
            var data = new Color[28 * 40];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(255, 228, 196);

            for (int y = 14; y < 32; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(139, 90, 43);

            for (int y = 32; y < 38; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(100, 60, 30);

            for (int y = 2; y < 6; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(100, 60, 80);

            for (int y = 0; y < 4; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(100, 60, 80);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateQuestNPCSprite()
        {
            var tex = CreateTexture(28, 40, new Color(0, 100, 0));
            var data = new Color[28 * 40];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(255, 228, 196);

            for (int y = 14; y < 32; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(0, 100, 0);

            for (int y = 32; y < 38; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(60, 80, 60);

            for (int y = 2; y < 6; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(100, 80, 60);

            for (int y = 8; y < 12; y++)
            {
                data[y * 28 + 10] = new Color(255, 215, 0);
                data[y * 28 + 11] = new Color(255, 215, 0);
                data[y * 28 + 16] = new Color(255, 215, 0);
                data[y * 28 + 17] = new Color(255, 215, 0);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateSmithNPCSprite()
        {
            var tex = CreateTexture(32, 44, new Color(80, 80, 90));
            var data = new Color[32 * 44];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(255, 228, 196);

            for (int y = 14; y < 36; y++)
                for (int x = 6; x < 26; x++)
                    data[y * 32 + x] = new Color(80, 80, 90);

            for (int y = 36; y < 42; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(60, 60, 70);

            for (int y = 0; y < 6; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(60, 60, 70);

            for (int y = 16; y < 28; y++)
            {
                data[y * 32 + 26] = new Color(150, 100, 50);
                data[y * 32 + 27] = new Color(150, 100, 50);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateEnchanterNPCSprite()
        {
            var tex = CreateTexture(28, 44, new Color(75, 0, 130));
            var data = new Color[28 * 44];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(220, 200, 180);

            for (int y = 14; y < 36; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(75, 0, 130);

            for (int y = 36; y < 42; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(50, 0, 100);

            for (int y = 0; y < 6; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(75, 0, 130);

            for (int y = 2; y < 6; y++)
                for (int x = 4; x < 10; x++)
                    data[y * 28 + x] = new Color(200, 150, 255);

            for (int y = 8; y < 12; y++)
            {
                data[y * 28 + 12] = new Color(255, 255, 100);
                data[y * 28 + 15] = new Color(255, 255, 100);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateTrainerNPCSprite()
        {
            var tex = CreateTexture(28, 44, new Color(255, 215, 0));
            var data = new Color[28 * 44];
            tex.GetData(data);

            for (int y = 4; y < 14; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(255, 228, 196);

            for (int y = 14; y < 36; y++)
                for (int x = 6; x < 22; x++)
                    data[y * 28 + x] = new Color(255, 215, 0);

            for (int y = 36; y < 42; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(200, 170, 0);

            for (int y = 0; y < 6; y++)
                for (int x = 8; x < 20; x++)
                    data[y * 28 + x] = new Color(255, 215, 0);

            for (int y = 14; y < 18; y++)
                for (int x = 10; x < 18; x++)
                    data[y * 28 + x] = new Color(255, 255, 255);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateGuardNPCSprite()
        {
            var tex = CreateTexture(32, 48, new Color(120, 120, 140));
            var data = new Color[32 * 48];
            tex.GetData(data);

            for (int y = 6; y < 16; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(255, 228, 196);

            for (int y = 16; y < 38; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(120, 120, 140);

            for (int y = 38; y < 46; y++)
                for (int x = 10; x < 22; x++)
                    data[y * 32 + x] = new Color(80, 80, 100);

            for (int y = 0; y < 8; y++)
                for (int x = 8; x < 24; x++)
                    data[y * 32 + x] = new Color(140, 140, 160);

            for (int y = 2; y < 6; y++)
            {
                for (int x = 12; x < 20; x++)
                    data[y * 32 + x] = new Color(200, 200, 220);
            }

            for (int y = 18; y < 30; y++)
            {
                data[y * 32 + 4] = new Color(180, 180, 200);
                data[y * 32 + 5] = new Color(180, 180, 200);
                data[y * 32 + 26] = new Color(180, 180, 200);
                data[y * 32 + 27] = new Color(180, 180, 200);
            }

            tex.SetData(data);
            return tex;
        }

        private void GenerateItemSprites()
        {
            _sprites["item_sword"] = CreateSwordSprite();
            _sprites["item_axe"] = CreateAxeSprite();
            _sprites["item_staff"] = CreateStaffSprite();
            _sprites["item_dagger"] = CreateDaggerSprite();
            _sprites["item_bow"] = CreateBowSprite();
            _sprites["item_shield"] = CreateShieldSprite();
            _sprites["item_helm"] = CreateHelmSprite();
            _sprites["item_chest"] = CreateChestSprite();
            _sprites["item_ring"] = CreateRingSprite();
            _sprites["item_amulet"] = CreateAmuletSprite();
            _sprites["item_potion_health"] = CreateHealthPotionSprite();
            _sprites["item_potion_mana"] = CreateManaPotionSprite();
            _sprites["item_gem_red"] = CreateRedGemSprite();
            _sprites["item_gem_blue"] = CreateBlueGemSprite();
            _sprites["item_gem_green"] = CreateGreenGemSprite();
        }

        private Texture2D CreateSwordSprite()
        {
            var tex = CreateTexture(8, 24, new Color(200, 200, 220));
            var data = new Color[8 * 24];
            tex.GetData(data);

            for (int y = 0; y < 18; y++)
                for (int x = 3; x < 5; x++)
                    data[y * 8 + x] = new Color(220, 220, 240);

            for (int y = 0; y < 2; y++)
                for (int x = 2; x < 6; x++)
                    data[y * 8 + x] = new Color(200, 200, 220);

            for (int y = 18; y < 22; y++)
                for (int x = 2; x < 6; x++)
                    data[y * 8 + x] = new Color(139, 90, 43);

            for (int y = 22; y < 24; y++)
                for (int x = 1; x < 7; x++)
                    data[y * 8 + x] = new Color(139, 90, 43);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateAxeSprite()
        {
            var tex = CreateTexture(12, 24, new Color(180, 180, 200));
            var data = new Color[12 * 24];
            tex.GetData(data);

            for (int y = 4; y < 22; y++)
                for (int x = 5; x < 7; x++)
                    data[y * 12 + x] = new Color(139, 90, 43);

            for (int y = 0; y < 10; y++)
            {
                int bladeW = 4 + y / 2;
                for (int x = 0; x < bladeW && x < 6; x++)
                    data[y * 12 + x] = new Color(180, 180, 200);
            }

            for (int y = 2; y < 8; y++)
            {
                for (int x = 6; x < 10; x++)
                    data[y * 12 + x] = new Color(180, 180, 200);
            }

            for (int y = 22; y < 24; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(139, 90, 43);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateStaffSprite()
        {
            var tex = CreateTexture(8, 28, new Color(100, 70, 50));
            var data = new Color[8 * 28];
            tex.GetData(data);

            for (int y = 4; y < 26; y++)
                for (int x = 3; x < 5; x++)
                    data[y * 8 + x] = new Color(100, 70, 50);

            for (int y = 0; y < 6; y++)
                for (int x = 1; x < 7; x++)
                    data[y * 8 + x] = new Color(75, 0, 130);

            for (int y = 1; y < 5; y++)
                for (int x = 2; x < 6; x++)
                    data[y * 8 + x] = new Color(100, 50, 200);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateDaggerSprite()
        {
            var tex = CreateTexture(6, 18, new Color(180, 180, 200));
            var data = new Color[6 * 18];
            tex.GetData(data);

            for (int y = 0; y < 12; y++)
                for (int x = 2; x < 4; x++)
                    data[y * 6 + x] = new Color(200, 200, 220);

            for (int y = 12; y < 16; y++)
                for (int x = 1; x < 5; x++)
                    data[y * 6 + x] = new Color(139, 90, 43);

            for (int y = 16; y < 18; y++)
                for (int x = 0; x < 6; x++)
                    data[y * 6 + x] = new Color(139, 90, 43);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateBowSprite()
        {
            var tex = CreateTexture(20, 24, new Color(139, 90, 43));
            var data = new Color[20 * 24];
            tex.GetData(data);

            for (int i = 0; i < 20; i++)
            {
                int y1 = 4 + i / 2;
                int y2 = 19 - i / 2;
                for (int x = 2; x < 6; x++)
                {
                    data[y1 * 20 + x] = new Color(139, 90, 43);
                    data[y2 * 20 + x] = new Color(139, 90, 43);
                }
            }

            for (int y = 4; y < 20; y++)
            {
                data[y * 20 + 10] = new Color(200, 180, 150);
                data[y * 20 + 11] = new Color(200, 180, 150);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateShieldSprite()
        {
            var tex = CreateTexture(20, 24, new Color(100, 100, 120));
            var data = new Color[20 * 24];
            tex.GetData(data);

            for (int y = 2; y < 22; y++)
            {
                int halfW = Math.Min(8, (y - 2) / 2 + 2);
                for (int x = 10 - halfW; x < 10 + halfW; x++)
                    data[y * 20 + x] = new Color(120, 120, 140);
            }

            for (int y = 4; y < 8; y++)
                for (int x = 8; x < 12; x++)
                    data[y * 20 + x] = new Color(200, 200, 100);

            for (int y = 10; y < 20; y++)
                for (int x = 8; x < 12; x++)
                    data[y * 20 + x] = new Color(180, 180, 80);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateHelmSprite()
        {
            var tex = CreateTexture(20, 20, new Color(120, 120, 140));
            var data = new Color[20 * 20];
            tex.GetData(data);

            for (int y = 6; y < 16; y++)
                for (int x = 4; x < 16; x++)
                    data[y * 20 + x] = new Color(140, 140, 160);

            for (int y = 2; y < 8; y++)
                for (int x = 6; x < 14; x++)
                    data[y * 20 + x] = new Color(120, 120, 140);

            for (int y = 0; y < 4; y++)
                for (int x = 8; x < 12; x++)
                    data[y * 20 + x] = new Color(100, 100, 120);

            for (int y = 10; y < 14; y++)
                for (int x = 6; x < 14; x++)
                    data[y * 20 + x] = new Color(60, 60, 80);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateChestSprite()
        {
            var tex = CreateTexture(24, 28, new Color(120, 80, 60));
            var data = new Color[24 * 28];
            tex.GetData(data);

            for (int y = 4; y < 24; y++)
                for (int x = 4; x < 20; x++)
                    data[y * 24 + x] = new Color(140, 100, 80);

            for (int y = 6; y < 10; y++)
                for (int x = 10; x < 14; x++)
                    data[y * 24 + x] = new Color(255, 215, 0);

            for (int y = 10; y < 22; y++)
                for (int x = 10; x < 14; x++)
                    data[y * 24 + x] = new Color(200, 160, 0);

            for (int y = 0; y < 6; y++)
                for (int x = 6; x < 18; x++)
                    data[y * 24 + x] = new Color(100, 60, 40);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateRingSprite()
        {
            var tex = CreateTexture(12, 12, new Color(200, 180, 50));
            var data = new Color[12 * 12];
            tex.GetData(data);

            for (int y = 2; y < 10; y++)
                for (int x = 2; x < 10; x++)
                    data[y * 12 + x] = new Color(220, 200, 100);

            for (int y = 3; y < 9; y++)
                for (int x = 3; x < 9; x++)
                    data[y * 12 + x] = new Color(100, 50, 50);

            for (int y = 4; y < 8; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(50, 50, 50);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateAmuletSprite()
        {
            var tex = CreateTexture(16, 20, new Color(255, 215, 0));
            var data = new Color[16 * 20];
            tex.GetData(data);

            for (int y = 0; y < 4; y++)
                for (int x = 6; x < 10; x++)
                    data[y * 16 + x] = new Color(200, 180, 50);

            for (int y = 4; y < 16; y++)
                for (int x = 4; x < 12; x++)
                    data[y * 16 + x] = new Color(255, 215, 0);

            for (int y = 6; y < 14; y++)
                for (int x = 6; x < 10; x++)
                    data[y * 16 + x] = new Color(100, 150, 255);

            for (int y = 16; y < 18; y++)
                for (int x = 5; x < 11; x++)
                    data[y * 16 + x] = new Color(200, 180, 50);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateHealthPotionSprite()
        {
            var tex = CreateTexture(12, 16, new Color(200, 50, 50));
            var data = new Color[12 * 16];
            tex.GetData(data);

            for (int y = 2; y < 6; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(150, 50, 50);

            for (int y = 4; y < 14; y++)
            {
                int halfW = (y - 4) / 2 + 2;
                for (int x = 6 - halfW; x < 6 + halfW; x++)
                    data[y * 12 + x] = new Color(200, 50, 50);
            }

            for (int y = 6; y < 12; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(255, 100, 100);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateManaPotionSprite()
        {
            var tex = CreateTexture(12, 16, new Color(50, 50, 200));
            var data = new Color[12 * 16];
            tex.GetData(data);

            for (int y = 2; y < 6; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(50, 50, 150);

            for (int y = 4; y < 14; y++)
            {
                int halfW = (y - 4) / 2 + 2;
                for (int x = 6 - halfW; x < 6 + halfW; x++)
                    data[y * 12 + x] = new Color(50, 50, 200);
            }

            for (int y = 6; y < 12; y++)
                for (int x = 4; x < 8; x++)
                    data[y * 12 + x] = new Color(100, 100, 255);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateRedGemSprite()
        {
            var tex = CreateTexture(10, 10, new Color(200, 50, 50));
            var data = new Color[10 * 10];
            tex.GetData(data);

            for (int y = 2; y < 8; y++)
                for (int x = 2; x < 8; x++)
                    data[y * 10 + x] = new Color(220, 80, 80);

            for (int y = 3; y < 7; y++)
                for (int x = 3; x < 7; x++)
                    data[y * 10 + x] = new Color(255, 120, 120);

            for (int y = 4; y < 6; y++)
                for (int x = 4; x < 6; x++)
                    data[y * 10 + x] = new Color(255, 200, 200);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateBlueGemSprite()
        {
            var tex = CreateTexture(10, 10, new Color(50, 50, 200));
            var data = new Color[10 * 10];
            tex.GetData(data);

            for (int y = 2; y < 8; y++)
                for (int x = 2; x < 8; x++)
                    data[y * 10 + x] = new Color(80, 80, 220);

            for (int y = 3; y < 7; y++)
                for (int x = 3; x < 7; x++)
                    data[y * 10 + x] = new Color(120, 120, 255);

            for (int y = 4; y < 6; y++)
                for (int x = 4; x < 6; x++)
                    data[y * 10 + x] = new Color(200, 200, 255);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateGreenGemSprite()
        {
            var tex = CreateTexture(10, 10, new Color(50, 150, 50));
            var data = new Color[10 * 10];
            tex.GetData(data);

            for (int y = 2; y < 8; y++)
                for (int x = 2; x < 8; x++)
                    data[y * 10 + x] = new Color(80, 180, 80);

            for (int y = 3; y < 7; y++)
                for (int x = 3; x < 7; x++)
                    data[y * 10 + x] = new Color(120, 220, 120);

            for (int y = 4; y < 6; y++)
                for (int x = 4; x < 6; x++)
                    data[y * 10 + x] = new Color(200, 255, 200);

            tex.SetData(data);
            return tex;
        }

        private void GenerateTileSprites()
        {
            _sprites["tile_grass"] = CreateGrassTileSprite();
            _sprites["tile_stone"] = CreateStoneTileSprite();
            _sprites["tile_water"] = CreateWaterTileSprite();
            _sprites["tile_sand"] = CreateSandTileSprite();
            _sprites["tile_dirt"] = CreateDirtTileSprite();
            _sprites["tile_wood_floor"] = CreateWoodFloorTileSprite();
            _sprites["tile_wall_stone"] = CreateStoneWallTileSprite();
        }

        private Texture2D CreateGrassTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(60, 120, 40));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    int variant = (x + y * 3) % 7;
                    byte g = (byte)(60 + variant * 8);
                    data[y * 32 + x] = new Color(40, g, 30);
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateStoneTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(100, 100, 110));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    bool isEdge = x == 0 || y == 0 || x == 31 || y == 31;
                    if (isEdge)
                        data[y * 32 + x] = new Color(70, 70, 80);
                    else
                    {
                        int variant = (x + y * 5) % 5;
                        data[y * 32 + x] = new Color((byte)(90 + variant * 5), (byte)(90 + variant * 5), (byte)(100 + variant * 5));
                    }
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateWaterTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(40, 80, 160));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    int wave = (x + y / 2) % 8;
                    byte b = (byte)(140 + wave * 3);
                    data[y * 32 + x] = new Color(30, 70, b);
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateSandTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(180, 160, 100));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    int variant = (x * 7 + y * 11) % 5;
                    data[y * 32 + x] = new Color((byte)(170 + variant * 8), (byte)(150 + variant * 6), (byte)(90 + variant * 4));
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateDirtTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(100, 70, 50));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    int variant = (x * 3 + y * 7) % 6;
                    data[y * 32 + x] = new Color((byte)(80 + variant * 10), (byte)(55 + variant * 7), (byte)(35 + variant * 5));
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateWoodFloorTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(139, 90, 43));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    bool isSeam = y % 8 == 0;
                    if (isSeam)
                        data[y * 32 + x] = new Color(100, 60, 25);
                    else
                    {
                        int grain = (x + y * 3) % 4;
                        data[y * 32 + x] = new Color((byte)(130 + grain * 3), (byte)(85 + grain * 2), (byte)(40 + grain));
                    }
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateStoneWallTileSprite()
        {
            var tex = CreateTexture(32, 32, new Color(80, 80, 90));
            var data = new Color[32 * 32];
            tex.GetData(data);

            for (int y = 0; y < 16; y++)
                for (int x = 0; x < 32; x++)
                {
                    bool isSeam = x % 16 == 0;
                    if (isSeam)
                        data[y * 32 + x] = new Color(60, 60, 70);
                    else
                        data[y * 32 + x] = new Color((byte)(70 + (x % 8) * 2), (byte)(70 + (x % 8) * 2), (byte)(85 + (x % 8) * 2));
                }

            for (int y = 16; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    bool isSeam = x % 16 == 0 || (y == 16 && x % 16 == 8);
                    if (isSeam)
                        data[y * 32 + x] = new Color(60, 60, 70);
                    else
                        data[y * 32 + x] = new Color((byte)(75 + (x % 8) * 2), (byte)(75 + (x % 8) * 2), (byte)(90 + (x % 8) * 2));
                }

            tex.SetData(data);
            return tex;
        }

        private void GenerateEffectSprites()
        {
            _sprites["effect_heal"] = CreateHealEffectSprite();
            _sprites["effect_fire"] = CreateFireEffectSprite();
            _sprites["effect_ice"] = CreateIceEffectSprite();
            _sprites["effect_lightning"] = CreateLightningEffectSprite();
            _sprites["effect_poison"] = CreatePoisonEffectSprite();
            _sprites["effect_hit"] = CreateHitEffectSprite();
        }

        private Texture2D CreateHealEffectSprite()
        {
            var tex = CreateTexture(16, 24, new Color(100, 255, 100));
            var data = new Color[16 * 24];
            tex.GetData(data);

            for (int y = 0; y < 24; y++)
            {
                int w = Math.Min(6, y / 2 + 2);
                for (int x = 8 - w; x < 8 + w; x++)
                    data[y * 16 + x] = new Color(150, 255, 150, 200);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateFireEffectSprite()
        {
            var tex = CreateTexture(20, 28, new Color(255, 100, 20));
            var data = new Color[20 * 28];
            tex.GetData(data);

            for (int y = 0; y < 28; y++)
            {
                int flameW = Math.Min(8, y / 2 + 2);
                for (int x = 10 - flameW; x < 10 + flameW; x++)
                {
                    byte r = (byte)(255 - y * 5);
                    byte g = (byte)(Math.Max(0, 150 - y * 4));
                    data[y * 20 + x] = new Color((byte)r, (byte)g, (byte)20, (byte)200);
                }
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateIceEffectSprite()
        {
            var tex = CreateTexture(20, 24, new Color(150, 200, 255));
            var data = new Color[20 * 24];
            tex.GetData(data);

            for (int i = 0; i < 20; i++)
            {
                data[i] = new Color(200, 230, 255, 200);
                data[23 * 20 + i] = new Color(200, 230, 255, 200);
                data[i * 20] = new Color(200, 230, 255, 200);
                data[i * 20 + 19] = new Color(200, 230, 255, 200);
            }

            for (int y = 4; y < 20; y++)
                for (int x = 4; x < 16; x++)
                    data[y * 20 + x] = new Color(180, 220, 255, 150);

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateLightningEffectSprite()
        {
            var tex = CreateTexture(12, 32, new Color(255, 255, 100));
            var data = new Color[12 * 32];
            tex.GetData(data);

            for (int y = 0; y < 32; y++)
            {
                int offset = ((y / 4) % 2) * 3 - 1;
                for (int x = 4 + offset; x < 8 + offset; x++)
                    data[y * 12 + x] = new Color(255, 255, 200, 220);
            }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreatePoisonEffectSprite()
        {
            var tex = CreateTexture(16, 16, new Color(50, 150, 50));
            var data = new Color[16 * 16];
            tex.GetData(data);

            for (int y = 0; y < 16; y++)
                for (int x = 0; x < 16; x++)
                {
                    int dist = Math.Abs(x - 8) + Math.Abs(y - 8);
                    if (dist < 8)
                    {
                        byte alpha = (byte)(150 - dist * 10);
                        data[y * 16 + x] = new Color((byte)80, (byte)200, (byte)80, alpha);
                    }
                }

            tex.SetData(data);
            return tex;
        }

        private Texture2D CreateHitEffectSprite()
        {
            var tex = CreateTexture(16, 16, new Color(255, 200, 100));
            var data = new Color[16 * 16];
            tex.GetData(data);

            for (int y = 0; y < 16; y++)
                for (int x = 0; x < 16; x++)
                {
                    int dist = Math.Abs(x - 8) + Math.Abs(y - 8);
                    if (dist < 8)
                    {
                        byte alpha = (byte)(200 - dist * 15);
                        data[y * 16 + x] = new Color((byte)255, (byte)220, (byte)150, alpha);
                    }
                }

            tex.SetData(data);
            return tex;
        }
    }
}