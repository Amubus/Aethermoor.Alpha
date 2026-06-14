<?php
namespace Aethermoor\Services;

/** Builds generation parameters for item icons (weapons, armor, consumables, etc.). */
final class ItemIconGeneratorService
{
    /**
     * Required inputs: item_category, name
     * Optional: rarity, style, enchanted, quantity_hint
     * item_category: weapon, armor, consumable, material, quest_item, crafting_component
     */
    public static function buildPrompt(array $inputs): array
    {
        $category  = $inputs['item_category'] ?? 'weapon';
        $name      = $inputs['name']          ?? 'item';
        $rarity    = $inputs['rarity']        ?? 'common';
        $style     = $inputs['style']         ?? 'pixel_art';
        $enchanted = !empty($inputs['enchanted']);

        $itemDesc    = self::itemDescription($category, $name, $rarity, $enchanted);
        $rarityColor = self::rarityAura($rarity, $enchanted);

        $prompt = "RPG inventory icon of $itemDesc, $rarityColor, "
            . "isometric single-item view, transparent background, "
            . "centered, clean edges, game-ready icon";

        $negative = 'blurry, multiple items, hands holding item, background, '
            . 'text label, watermark, drop shadow, low quality';

        $title = ucwords($name) . ' (' . ucfirst($rarity) . ' ' . ucfirst($category) . ')';

        return [
            'ok'              => true,
            'asset_type'      => 'item_icon',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 64,
            'height'          => 64,
            'metadata'        => [
                'item_category' => $category,
                'name'          => $name,
                'rarity'        => $rarity,
                'enchanted'     => $enchanted,
            ],
        ];
    }

    private static function itemDescription(
        string $cat, string $name, string $rarity, bool $enchanted
    ): string {
        $enchStr = $enchanted ? ' with magical glow' : '';
        $rarStr  = $rarity !== 'common' ? ucfirst($rarity) . ' ' : '';
        return match ($cat) {
            'weapon'              => "{$rarStr}$name weapon$enchStr, detailed craftsmanship",
            'armor'               => "{$rarStr}$name armor piece$enchStr",
            'consumable'          => "$name consumable potion/food item$enchStr",
            'material'            => "$name crafting material or resource",
            'quest_item'          => "$name unique quest item, glowing importance indicator",
            'crafting_component'  => "$name crafting component or ingredient",
            default               => "{$rarStr}$name$enchStr",
        };
    }

    private static function rarityAura(string $rarity, bool $enchanted): string
    {
        $base = match ($rarity) {
            'common'    => 'grey border, plain presentation',
            'uncommon'  => 'green subtle glow',
            'rare'      => 'blue magical aura',
            'epic'      => 'purple radiant glow',
            'legendary' => 'golden legendary aura, ornate frame',
            default     => 'clean presentation',
        };
        return $enchanted ? $base . ', arcane runes' : $base;
    }
}
