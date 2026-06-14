<?php
namespace Aethermoor\Services;

/** Builds generation parameters for NPC full-body art (dialogue, world, shop displays). */
final class NpcArtGeneratorService
{
    /**
     * Required inputs: name
     * Optional: npc_role, faction, style, mood, special_trait
     * npc_role: merchant, guard, innkeeper, blacksmith, wizard, farmer, noble, priest, thief
     */
    public static function buildPrompt(array $inputs): array
    {
        $name    = $inputs['name']       ?? 'NPC';
        $role    = $inputs['npc_role']   ?? 'townsperson';
        $faction = $inputs['faction']    ?? null;
        $mood    = $inputs['mood']       ?? 'neutral';
        $style   = $inputs['style']      ?? 'painted';
        $trait   = $inputs['special_trait'] ?? null;

        $roleDesc    = self::roleDescription($role);
        $factionDesc = $faction ? ", aligned with the $faction" : '';
        $moodDesc    = self::moodDescription($mood);
        $traitDesc   = $trait  ? ", $trait" : '';

        $prompt = "Full-body character art of $name the $roleDesc$factionDesc, "
            . "$moodDesc demeanor, $traitDesc "
            . "fantasy RPG NPC design, standing idle pose, "
            . "transparent background, detailed costume and props";

        $negative = 'blurry, watermark, background scene, multiple characters, '
            . 'combat pose, weapon drawn, text overlay, incomplete figure';

        $title = "$name (" . ucfirst($role) . ')';
        if ($faction) { $title .= " — $faction"; }

        return [
            'ok'              => true,
            'asset_type'      => 'npc_art',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 256,
            'height'          => 512,
            'metadata'        => [
                'name'         => $name,
                'npc_role'     => $role,
                'faction'      => $faction,
                'mood'         => $mood,
                'special_trait'=> $trait,
            ],
        ];
    }

    private static function roleDescription(string $role): string
    {
        return match ($role) {
            'merchant'    => 'traveling merchant with wares and coin purse',
            'guard'       => 'armored city guard standing at attention',
            'innkeeper'   => 'friendly innkeeper with apron and keys',
            'blacksmith'  => 'burly blacksmith with hammer and leather apron',
            'wizard'      => 'robed wizard with staff and spell components',
            'farmer'      => 'weathered farmer with tools',
            'noble'       => 'richly dressed noble with authority',
            'priest'      => 'holy priest in religious vestments',
            'thief'       => 'hooded rogue with hidden weapons',
            'quest_giver' => 'distinguished quest giver with an urgent look',
            default       => "$role character",
        };
    }

    private static function moodDescription(string $mood): string
    {
        return match ($mood) {
            'neutral'   => 'calm and approachable',
            'friendly'  => 'cheerful and welcoming',
            'stern'     => 'serious and no-nonsense',
            'mysterious'=> 'enigmatic with knowing eyes',
            'worried'   => 'concerned and troubled',
            default     => $mood,
        };
    }
}
