<?php
namespace Aethermoor\Services;

/** Builds generation parameters for world art: terrain, buildings, props, tiles, dungeons. */
final class WorldAssetGeneratorService
{
    /**
     * Required inputs: world_category, name
     * Optional: biome, style, time_of_day, damaged, asset_subtype
     * world_category: terrain, building, prop, dungeon, decoration, tile
     */
    public static function buildPrompt(array $inputs): array
    {
        $category   = $inputs['world_category'] ?? 'prop';
        $name       = $inputs['name']           ?? 'world asset';
        $biome      = $inputs['biome']          ?? 'forest';
        $style      = $inputs['style']          ?? 'pixel_art';
        $timeOfDay  = $inputs['time_of_day']    ?? 'day';
        $damaged    = !empty($inputs['damaged']);
        $subtype    = $inputs['asset_subtype']  ?? null;

        $catDesc    = self::categoryDescription($category, $name, $subtype, $damaged);
        $biomeDesc  = self::biomeDescription($biome);
        $lightDesc  = self::lightingDescription($timeOfDay);

        $prompt = "$catDesc, $biomeDesc environment, $lightDesc, "
            . "top-down RPG world asset, isometric-friendly, "
            . "transparent background, tileable if applicable, game-ready";

        $negative = 'characters in scene, UI elements, text, watermark, '
            . 'blurry, inconsistent perspective, modern elements, photo texture';

        $title = ucwords($name);
        if ($biome)   { $title .= " ($biome)"; }
        if ($damaged) { $title .= ' [Ruined]'; }
        $title .= ' — ' . ucfirst($category);

        $isWide = in_array($category, ['terrain', 'dungeon']);
        $width  = $isWide ? 256 : 128;
        $height = $isWide ? 256 : 128;

        return [
            'ok'              => true,
            'asset_type'      => $category === 'tile' ? 'tile' : 'world',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => $width,
            'height'          => $height,
            'metadata'        => [
                'world_category' => $category,
                'name'           => $name,
                'biome'          => $biome,
                'time_of_day'    => $timeOfDay,
                'damaged'        => $damaged,
                'asset_subtype'  => $subtype,
            ],
        ];
    }

    private static function categoryDescription(
        string $cat, string $name, ?string $subtype, bool $damaged
    ): string {
        $damageStr = $damaged ? ', ruined and overgrown' : '';
        return match ($cat) {
            'terrain'    => "terrain patch of $name$damageStr, natural ground cover",
            'building'   => "fantasy building: $name$damageStr, architectural detail",
            'prop'       => "world prop object: $name$damageStr, decorative element",
            'dungeon'    => "dungeon segment: $name$damageStr, dark stone architecture",
            'decoration' => "decorative world element: $name$damageStr",
            'tile'       => "seamlessly tileable texture: $name, uniform pattern",
            default      => "$name$damageStr",
        };
    }

    private static function biomeDescription(string $biome): string
    {
        return match ($biome) {
            'forest'     => 'dense magical forest, rich greens and dappled light',
            'dungeon'    => 'underground dungeon, dark stone, torchlit',
            'desert'     => 'arid desert, sandy tones, scorched',
            'ocean'      => 'coastal seafront, wet rocks, sea spray',
            'mountain'   => 'high altitude rocky terrain, snow-capped',
            'volcanic'   => 'volcanic wasteland, lava flows, ash',
            'shadow'     => 'shadow realm, dark ethereal mist, purple haze',
            'celestial'  => 'celestial plane, glowing clouds, divine light',
            'town'       => 'medieval town district, cobblestones, market stalls',
            'grassland'  => 'open grassy plains, wildflowers',
            'swamp'      => 'murky swamp, mossy, foggy',
            default      => "$biome setting",
        };
    }

    private static function lightingDescription(string $timeOfDay): string
    {
        return match ($timeOfDay) {
            'day'     => 'bright daylight',
            'dusk'    => 'warm golden hour sunset lighting',
            'night'   => 'moonlit night, cool blue shadows',
            'dawn'    => 'soft early morning mist',
            'stormy'  => 'overcast dramatic storm lighting',
            default   => 'neutral lighting',
        };
    }
}
