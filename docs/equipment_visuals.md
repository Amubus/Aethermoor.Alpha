# Equipment Visuals
**Phase 6.25 — System 12**  
**Date:** 2026-06-14

---

## Problem (Before Phase 6.25)

`_buildRenderState()` in `main.js` always set `spriteId: 'player'` with no equipment data:

```js
// BEFORE (broken)
entities.push({
    spriteId: 'player',
    // No colors, no classKey, no equipment data
});
```

`SpriteGenerator.drawPlayer()` therefore always drew the same generic character regardless of what was equipped.

---

## Fix

### Backend — `GameController::buildPlayerData()`

Equipment is fetched via `ItemRepository::equipment($charId)` and converted to a color map:

```php
private static function itemColor(array $item): string {
    return match (strtolower($item['rarity'] ?? 'common')) {
        'unique'  => '#e8c84a', // gold
        'epic'    => '#9b59b6', // purple
        'rare'    => '#e8c43e', // yellow
        'magic'   => '#4a9be8', // blue
        default   => '#aaaaaa', // grey
    };
}
```

`playerData.colors` in the world state join response:
```json
{
  "colors": {
    "main_hand": "#aaaaaa",
    "chest":     "#4a9be8",
    "head":      "#e8c43e"
  }
}
```

### Frontend — `_buildRenderState()`

Equipment colors are read from `this.worldState.playerData.colors` and attached to the player entity:

```js
const equipColors = this.worldState?.playerData?.colors || {};
entities.push({
    spriteId: 'player',
    colors: equipColors,
    classKey: player.classKey || 'warrior',
    ...
});
```

### `SpriteGenerator.drawPlayer(ctx, entity)`

Already accepts `colors.armor` etc. — `_buildRenderState()` was simply never passing it. No changes needed to SpriteGenerator itself.

---

## Equipment Slot → Visual Layer

| Slot | Visual Effect |
|---|---|
| `main_hand` | Weapon drawn in right hand; color tints the blade/staff/bow |
| `off_hand` | Shield/tome shown in left hand |
| `head` | Helmet drawn on head; color matches rarity tier |
| `chest` | Body armor color replaces default robe/tunic color |
| `hands` | Glove color on hands |
| `feet` | Boot color on feet |
| `ring` | Small glow ring around character (color = rarity) |
| `amulet` | Small pendant glow at neck |

---

## Rarity Visual Tiers

| Rarity | Color | Effect |
|---|---|---|
| common | Grey `#aaaaaa` | No special effect |
| magic | Blue `#4a9be8` | Subtle blue tint |
| rare | Yellow `#e8c43e` | Yellow glow edge |
| epic | Purple `#9b59b6` | Purple particle aura |
| unique | Gold `#e8c84a` | Gold shimmer animation |

---

## Verification

1. Create character, enter Ashfall Crossing
2. Interact with Torven Ironmark (blacksmith) → buy Iron Sword (common)
3. Equip Iron Sword → character right arm shows grey weapon silhouette
4. Find a Magic item → equip → equipment tint changes to blue
5. Check inventory panel: equipped slot shows item icon in correct color
