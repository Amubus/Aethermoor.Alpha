<?php
namespace Aethermoor\Services;

/**
 * Builds generation parameters for player/monster/NPC sprite sheets.
 * Output is consumed by AssetAuditService::generate().
 */
final class SpriteGeneratorService
{
    private const ANIMATION_VARIANTS = ['idle', 'walk', 'attack', 'cast', 'hit', 'death'];
    private const DIRECTIONAL        = ['south', 'north', 'east', 'west'];

    /**
     * Supported subject_types: player_class, monster, boss, npc, enemy
     *
     * Required inputs: subject_type, name
     * Optional: class (for player_class), variant (idle/walk/etc), direction, style, rarity
     */
    public static function buildPrompt(array $inputs): array
    {
        $type    = $inputs['subject_type'] ?? 'player_class';
        $name    = $inputs['name']         ?? 'character';
        $variant = $inputs['variant']      ?? 'idle';
        $dir     = $inputs['direction']    ?? 'south';
        $style   = $inputs['style']        ?? 'pixel_art';
        $rarity  = $inputs['rarity']       ?? 'common';

        $subjectDesc = self::subjectDescription($type, $name, $inputs);
        $variantDesc = self::variantDescription($variant, $dir);
        $rarityDesc  = $rarity !== 'common' ? ", $rarity tier visual flair" : '';

        $prompt = "$subjectDesc, $variantDesc animation frame, RPG top-down sprite"
            . ", transparent background, centered, game-ready asset$rarityDesc";

        $negative = 'blurry, watermark, background scenery, multiple characters, '
            . 'text overlay, low resolution, stretched, distorted proportions';

        $title = ucfirst($type) . ': ' . $name . ' — ' . ucfirst($variant) . ' (' . ucfirst($dir) . ')';

        return [
            'ok'              => true,
            'asset_type'      => 'sprite',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 64,
            'height'          => 64,
            'metadata'        => [
                'subject_type' => $type,
                'name'         => $name,
                'variant'      => $variant,
                'direction'    => $dir,
                'rarity'       => $rarity,
            ],
        ];
    }

    /** Return all variant+direction combos for a full sprite sheet batch. */
    public static function allVariants(): array
    {
        $combos = [];
        foreach (self::ANIMATION_VARIANTS as $v) {
            foreach (self::DIRECTIONAL as $d) {
                $combos[] = ['variant' => $v, 'direction' => $d];
            }
        }
        return $combos;
    }

    private static function subjectDescription(string $type, string $name, array $inputs): string
    {
        return match ($type) {
            'player_class' => "$name class character, humanoid RPG hero, equipped with class weapons/armor",
            'monster'      => "$name monster creature, fantasy RPG enemy",
            'boss'         => "$name boss enemy, powerful and imposing, detailed design",
            'npc'          => "$name NPC character, friendly townsperson, distinct appearance",
            'enemy'        => "$name enemy combatant, hostile appearance",
            default        => "$name character",
        };
    }

    private static function variantDescription(string $variant, string $direction): string
    {
        $dirStr = "facing $direction";
        return match ($variant) {
            'idle'   => "standing idle pose, $dirStr",
            'walk'   => "mid-walk step pose, $dirStr",
            'attack' => "weapon attack swing pose, $dirStr",
            'cast'   => "spellcasting pose with magical effect, $dirStr",
            'hit'    => "recoiling from damage hit reaction, $dirStr",
            'death'  => "death/fallen pose, $dirStr",
            default  => "$variant pose, $dirStr",
        };
    }
}
