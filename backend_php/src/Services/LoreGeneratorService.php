<?php
namespace Aethermoor\Services;

final class LoreGeneratorService
{
    private const VALID_TYPES = ['history','book','journal','legend','rumor','political','faction','world'];

    public static function buildPrompt(array $inputs): array
    {
        $region   = $inputs['region']   ?? 'the realm';
        $faction  = $inputs['faction']  ?? null;
        $theme    = $inputs['theme']    ?? 'history';
        $event    = $inputs['event']    ?? null;
        $category = $inputs['category'] ?? 'history';

        $system = 'You are a lore writer for a dark fantasy ARPG inspired by Diablo 2 and Path of Exile. '
                . 'Write immersive, atmospheric world lore that rewards exploration and reading. '
                . 'Tone: dark, grim, hopeful undercurrents, history of ancient wars and fallen civilisations. '
                . 'Respond ONLY with a valid JSON object. No prose before or after the JSON.';

        $user = "Generate lore for Aethermoor:\n"
              . "- Region: $region\n"
              . ($faction ? "- Faction: $faction\n" : '')
              . "- Theme: $theme\n"
              . ($event   ? "- Event: $event\n"   : '')
              . "- Lore category: $category\n\n"
              . "Return exactly this JSON:\n"
              . json_encode([
                  'lore_key'       => 'snake_case unique key',
                  'title'          => 'Lore entry title (as it appears in-game)',
                  'lore_type'      => $category,
                  'content'        => 'Full lore text (300-600 words). Dark fantasy tone. May use in-world voice (diary, historical record, legend, etc.)',
                  'world_notes'    => 'GM notes: what historical facts this references, what zones/NPCs it connects to',
                  'faction_notes'  => 'How this affects or references existing factions (if any)',
                  'rumors'         => ['Short rumor 1 a tavern NPC might say', 'Short rumor 2'],
                  'political'      => 'Political or power implications of this lore (or null)',
                  'tags'           => ['tag1', 'tag2', 'tag3'],
                  'region_key'     => 'snake_case region key or null',
                  'faction_key'    => 'snake_case faction key or null',
              ], JSON_PRETTY_PRINT);

        return ['ok' => true, 'system_prompt' => $system, 'user_prompt' => $user];
    }

    public static function validate(array $inputs): array
    {
        $errors = [];
        if (isset($inputs['category']) && !in_array($inputs['category'], self::VALID_TYPES, true)) {
            $errors[] = 'Invalid category. Valid: ' . implode(', ', self::VALID_TYPES);
        }
        return $errors;
    }

    public static function defaultTitle(array $inputs): string
    {
        $region   = ucfirst($inputs['region']   ?? 'Realm');
        $category = ucfirst($inputs['category'] ?? 'Lore');
        $theme    = ucfirst($inputs['theme']    ?? '');
        return "$category: $theme ($region)";
    }
}
