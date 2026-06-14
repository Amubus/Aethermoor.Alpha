<?php
namespace Aethermoor\Services;

/** Builds generation parameters for equipment visuals (all armor/weapon slots). */
final class EquipmentGeneratorService
{
    private const SLOTS = [
        'head', 'chest', 'hands', 'legs', 'feet', 'main_hand', 'off_hand', 'two_hand',
        'ring', 'necklace', 'cloak', 'belt',
    ];

    /**
     * Required inputs: slot, name
     * Optional: rarity, damaged, upgraded, style, class_restriction
     */
    public static function buildPrompt(array $inputs): array
    {
        $slot    = $inputs['slot']   ?? 'chest';
        $name    = $inputs['name']   ?? 'equipment';
        $rarity  = $inputs['rarity'] ?? 'common';
        $style   = $inputs['style']  ?? 'painted';
        $damaged = !empty($inputs['damaged']);
        $upgraded= !empty($inputs['upgraded']);
        $classR  = $inputs['class_restriction'] ?? null;

        $equipDesc   = self::equipmentDescription($slot, $name, $rarity, $damaged, $upgraded, $classR);
        $variantNote = self::variantNote($damaged, $upgraded);

        $prompt = "Fantasy RPG equipment: $equipDesc, $variantNote, "
            . "detailed game art, isolated on transparent background, "
            . "front-facing display pose, high quality";

        $negative = 'character wearing it, multiple pieces, background scene, '
            . 'blurry, watermark, text, low quality, incomplete';

        $title = ucwords($name);
        if ($damaged)  { $title .= ' (Damaged)'; }
        if ($upgraded) { $title .= ' (Upgraded)'; }
        $title .= ' — ' . ucfirst($rarity) . ' ' . ucfirst(str_replace('_', ' ', $slot));

        return [
            'ok'              => true,
            'asset_type'      => 'equipment',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 128,
            'height'          => 128,
            'metadata'        => [
                'slot'              => $slot,
                'name'              => $name,
                'rarity'            => $rarity,
                'damaged'           => $damaged,
                'upgraded'          => $upgraded,
                'class_restriction' => $classR,
            ],
        ];
    }

    public static function validSlots(): array { return self::SLOTS; }

    private static function equipmentDescription(
        string $slot, string $name, string $rarity,
        bool $damaged, bool $upgraded, ?string $class
    ): string {
        $classStr  = $class   ? " ($class class)" : '';
        $rarityStr = ucfirst($rarity);
        $slotLabel = ucfirst(str_replace('_', ' ', $slot));
        return "$rarityStr $name $slotLabel$classStr, fantasy design, intricate details";
    }

    private static function variantNote(bool $damaged, bool $upgraded): string
    {
        if ($damaged && $upgraded) { return 'heavily repaired with visible upgrades'; }
        if ($damaged)  { return 'visibly worn and cracked, battle-scarred'; }
        if ($upgraded) { return 'enhanced with glowing upgrade runes, superior craftsmanship'; }
        return 'pristine condition';
    }
}
