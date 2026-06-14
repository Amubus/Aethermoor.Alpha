<?php
namespace Aethermoor\Services;

/** Builds generation parameters for character portraits (player, NPC, boss, faction). */
final class PortraitGeneratorService
{
    /**
     * Required inputs: subject_type, name
     * Optional: class, faction, mood, style, rarity
     * subject_type: player, npc, boss, merchant, quest_giver, faction_leader
     */
    public static function buildPrompt(array $inputs): array
    {
        $type    = $inputs['subject_type'] ?? 'npc';
        $name    = $inputs['name']         ?? 'character';
        $mood    = $inputs['mood']         ?? 'neutral';
        $style   = $inputs['style']        ?? 'painted';
        $faction = $inputs['faction']      ?? null;
        $class   = $inputs['class']        ?? null;

        $subjectDesc = self::subjectDescription($type, $name, $class, $faction);
        $moodDesc    = self::moodDescription($mood);

        $prompt = "Portrait of $subjectDesc, $moodDesc expression, close-up bust shot, "
            . "fantasy RPG art, detailed face, dramatic lighting, painterly";

        $negative = 'blurry, watermark, full body, weapon in hand, background clutter, '
            . 'multiple faces, text overlay, low quality, cartoon caricature';

        $title = ucfirst($type) . ' Portrait: ' . $name;
        if ($faction) { $title .= " ($faction)"; }

        return [
            'ok'              => true,
            'asset_type'      => 'portrait',
            'title'           => $title,
            'prompt'          => $prompt,
            'negative_prompt' => $negative,
            'style'           => $style,
            'width'           => 256,
            'height'          => 256,
            'metadata'        => [
                'subject_type' => $type,
                'name'         => $name,
                'mood'         => $mood,
                'faction'      => $faction,
                'class'        => $class,
            ],
        ];
    }

    private static function subjectDescription(
        string $type, string $name, ?string $class, ?string $faction
    ): string {
        $factionStr = $faction ? " of the $faction faction" : '';
        $classStr   = $class   ? ", $class class" : '';
        return match ($type) {
            'player'         => "a $name player character$classStr$factionStr",
            'npc'            => "an NPC named $name$factionStr, distinct personality",
            'boss'           => "the fearsome boss $name$factionStr, imposing and powerful",
            'merchant'       => "a merchant named $name$factionStr, shrewd and experienced",
            'quest_giver'    => "a quest giver named $name$factionStr, wise and authoritative",
            'faction_leader' => "the faction leader $name$factionStr, commanding presence",
            default          => "$name$factionStr",
        };
    }

    private static function moodDescription(string $mood): string
    {
        return match ($mood) {
            'neutral'   => 'calm and composed',
            'friendly'  => 'warm and welcoming smile',
            'stern'     => 'serious and stern',
            'fearsome'  => 'intimidating and menacing',
            'wise'      => 'thoughtful and wise',
            'mysterious'=> 'enigmatic and mysterious',
            default     => $mood,
        };
    }
}
