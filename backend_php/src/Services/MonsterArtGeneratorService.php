<?php
namespace Aethermoor\Services;

/** Builds generation parameters for monster battle art (full-body combat view). */
final class MonsterArtGeneratorService
{
    /**
     * Required inputs: name
     * Optional: monster_type, level_tier, biome, style, elite
     * monster_type: beast, undead, demon, elemental, humanoid, construct, dragon, aberration
     * level_tier: 1=weak, 2=standard, 3=powerful, 4=elite
     * biome: forest, dungeon, desert, ocean, mountain, volcanic, shadow, celestial
     */
    public static function buildPrompt(array $inputs): array
    {
        $name    = $inputs['name']         ?? 'monster';
        $type    = $inputs['monster_type'] ?? 'beast';
        $tier    = (int)($inputs['level_tier'] ?? 2);
        $biome   = $inputs['biome']        ?? 'dungeon';
        $style   = $inputs['style']        ?? 'painted';
        $elite   = !empty($inputs['elite']);

        $typeDesc  = self::typeDescription($type);
        $tierDesc  = self::tierDescription($tier, $elite);
        $biomeDesc = self::biomeInfluence($biome);

        $prompt = "$name — $typeDesc, $tierDesc, $biomeDesc, "
            . "dynamic battle stance, RPG monster art, isolated on transparent background, "
            . "full body visible, detailed and menacing";

        $negative = 'blurry, watermark, background landscape, text, multiple creatures, '
            . 'cute/friendly appearance, low quality, poorly drawn anatomy';

        $title = ($elite ? 'Elite ' : '') . ucwords($name)
            . ' (' . ucfirst($type) . ' — Tier ' . $tier . ')';

        return [
            'ok'              => true,
            'asset_type'      => 'monster',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 256,
            'height'          => 256,
            'metadata'        => [
                'name'         => $name,
                'monster_type' => $type,
                'level_tier'   => $tier,
                'biome'        => $biome,
                'elite'        => $elite,
            ],
        ];
    }

    private static function typeDescription(string $type): string
    {
        return match ($type) {
            'beast'      => 'ferocious wild beast with natural weapons',
            'undead'     => 'undead abomination, decaying flesh, dark energy',
            'demon'      => 'demonic entity with infernal features',
            'elemental'  => 'elemental creature composed of natural energy',
            'humanoid'   => 'humanoid creature with distinct non-human features',
            'construct'  => 'magical construct, animated armor or golem',
            'dragon'     => 'draconic creature with scales and wings',
            'aberration' => 'eldritch aberration, otherworldly and bizarre anatomy',
            default      => "$type type creature",
        };
    }

    private static function tierDescription(int $tier, bool $elite): string
    {
        $eliteStr = $elite ? 'glowing elite aura, ' : '';
        return match ($tier) {
            1 => $eliteStr . 'small and scrappy, weak appearance',
            2 => $eliteStr . 'standard combat-ready form',
            3 => $eliteStr . 'powerful and imposing, heavily armored',
            4 => $eliteStr . 'massive and terrifying, boss-tier presence',
            default => $eliteStr . 'standard form',
        };
    }

    private static function biomeInfluence(string $biome): string
    {
        return match ($biome) {
            'forest'    => 'mossy forest creature, bark and leaf textures',
            'dungeon'   => 'adapted to darkness, pale or bioluminescent',
            'desert'    => 'sand-colored, sun-scorched appearance',
            'ocean'     => 'aquatic features, scaled or barnacled',
            'mountain'  => 'rocky grey textures, cold-adapted',
            'volcanic'  => 'fire and magma integrated into body',
            'shadow'    => 'wreathed in shadow and dark mist',
            'celestial' => 'ethereal glow, cosmic appearance',
            default     => 'neutral environment coloring',
        };
    }
}
