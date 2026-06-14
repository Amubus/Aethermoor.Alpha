# Renderer Verification
**Phase 6.25 — System 7**  
**Date:** 2026-06-14

---

## Renderer Architecture

Aethermoor uses a 6-layer canvas renderer with offscreen compositing:

| Layer | Canvas | Content | z-index |
|---|---|---|---|
| 0 | ground | Tile terrain (grass, stone, cobble, dirt, water) | Base |
| 1 | decor | Environmental detail, tile decorations | +1 |
| 2 | objects | Static world objects (chests, doors, portals) | +2 |
| 3 | entities | Monsters, NPCs, player character | +3 |
| 4 | effects | Combat effects (hit flashes, explosions, loot drops) | +4 |
| 5 | ui | Health bars, damage numbers, NPC name labels | +5 |

All layers are composited each frame via `ctx.drawImage()` onto the main canvas.

---

## Tile Rendering

### Before Phase 6.25
`loadZone()` received no `tiles[]` array → ground layer was never drawn → black screen.

### After Phase 6.25

`ZoneRuntimeGenerator::generate()` returns:
```js
tiles: [{x:0,y:0,type:"grass",color:"#4a7a3a",solid:false}, ...]
```

`loadZone()` in `main.js` receives this and stores it. The ground layer renderer iterates `tiles[]` and for each tile:
1. Offsets by `camera.x/y`
2. If in viewport: fills `32×32px` rect at `(tile.x * 32 - cam.x, tile.y * 32 - cam.y)` using `tile.color`
3. If `tile.solid`: marks as impassable in the collision map

### Tile Type → Color Map

| Type | Color | Solid |
|---|---|---|
| grass | `#4a7a3a` | false |
| stone | `#888888` | false |
| cobble | `#999966` | false |
| dirt | `#8b6914` | false |
| water | `#1a4a7a` | **true** |
| void | `#1a1a2a` | **true** |
| wood | `#6b4226` | false |
| sand | `#c8a83a` | false |
| snow | `#dde8f0` | false |
| lava | `#cc4400` | **true** |

---

## Entity Rendering

### Player
`_buildRenderState()` now passes:
- `spriteId: 'player'`
- `classKey: player.classKey` (warrior/mage/rogue)
- `colors: equipColors` (equipment color map from `playerData.colors`)

`SpriteGenerator.drawPlayer(ctx, entity)` uses `entity.colors` to tint armor/weapon layers.

### Monsters
`ZoneRuntimeGenerator::liveEntities()` returns entities with `sprite` field set by `monsterSprite()`:

| Monster key contains | Sprite type |
|---|---|
| skeleton, risen, barrow | `skeleton` |
| shade, ghost, wraith | `undead` |
| wolf, dog, stag, crow, rat | `beast` |
| spider, crawler | `insect` |
| treant, plant, golem | `elemental` |
| ignathar, void | `demon` |
| (default) | `demon` |

### NPCs
Runtime NPCs have `sprite: 'npc'`. The NPC renderer draws a generic humanoid figure with a color based on the NPC's `role`:
- vendor → green tint
- trainer → blue tint
- quest giver → yellow tint (golden exclamation mark overlay)
- talk → grey tint

---

## Camera System

- Fixed-timestep 60Hz update + variable render with interpolation
- Camera follows player entity via `this.camera.init(player)`
- Bounds clamped to zone size (2048×2048px)
- Viewport culling: entities outside viewport ± 128px margin not rendered

---

## Portals

Portals rendered as glowing rectangles on the objects layer:
- Position: `portal.x, portal.y` (pixel coordinates from ZoneRuntimeGenerator)
- Size: 64×64px (TILE_PX×2)
- Color: `#9966cc` (purple) with pulsing alpha animation
- Label: zone name shown on hover/proximity

---

## Verification Criteria

| Criterion | Method |
|---|---|
| Ground layer draws | Enter Ashfall Crossing; coloured tiles visible, not black screen |
| Correct zone theme | Ashfall Crossing shows stone/cobble dominant tiles |
| NPC sprites render | NPC figures visible near zone spawn point |
| Monster sprites render | Enter Whispering Fields; enemy figures visible |
| Player sprite renders | Character visible, moves with keyboard |
| Equipment visual change | Equip a weapon; character sprite arm updates |
| Portals render | Yellow/purple glow at zone edges where connections exist |
