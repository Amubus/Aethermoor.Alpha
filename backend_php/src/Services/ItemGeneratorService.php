<?php
namespace Aethermoor\Services;

final class ItemGeneratorService
{
    private const VALID_TYPES      = ['weapon','armor','accessory','consumable','material'];
    private const VALID_RARITIES   = ['normal','magic','rare','unique','legendary'];
    private const VALID_DAMAGE_STYLES = ['melee_physical','ranged_physical','spell_fire','spell_cold','spell_lightning','spell_shadow','spell_holy'];

    public static function buildPrompt(array $inputs): array
    {
        $type        = $inputs['type']         ?? 'weapon';
        $level       = (int)($inputs['level']  ?? 10);
        $theme       = $inputs['theme']        ?? 'dark fantasy';
        $rarity      = $inputs['rarity']       ?? 'magic';
        $class       = $inputs['class']        ?? null;
        $damageStyle = $inputs['damage_style'] ?? null;

        $system = 'You are an item designer for a dark fantasy ARPG inspired by Diablo 2 and Path of Exile. '
                . 'Create balanced, flavourful items with interesting affixes and dark lore. '
                . 'Respond ONLY with a valid JSON object. No prose before or after the JSON.';

        $user = "Generate a $rarity $type for Aethermoor:\n"
              . "- Item level: $level\n"
              . "- Theme: $theme\n"
              . ($class       ? "- Intended class: $class\n"        : '')
              . ($damageStyle ? "- Damage style: $damageStyle\n" : '')
              . "\nReturn exactly this JSON:\n"
              . json_encode([
                  'template_key'  => 'snake_case unique key',
                  'name'          => 'Item name with flavour',
                  'item_type'     => $type,
                  'equip_slot'    => 'head|chest|hands|legs|feet|main_hand|off_hand|ring|amulet|belt or null',
                  'level_req'     => $level,
                  'rarity'        => $rarity,
                  'base_stats'    => ['stat_name' => 'value — e.g. damage_min, armor, life'],
                  'affixes'       => [
                      ['type' => 'prefix|suffix', 'name' => 'Affix name', 'effect' => 'Effect description', 'value' => 0],
                  ],
                  'lore'          => '2-3 sentences of dark, evocative item lore',
                  'drop_suggestions' => ['monster_key_1', 'zone_key_1'],
                  'balance_notes' => 'DPS or effective HP estimate and design rationale',
                  'vendor_value'  => 0,
                  'stackable'     => false,
              ], JSON_PRETTY_PRINT);

        return ['ok' => true, 'system_prompt' => $system, 'user_prompt' => $user];
    }

    public static function validate(array $inputs): array
    {
        $errors = [];
        if (isset($inputs['type']) && !in_array($inputs['type'], self::VALID_TYPES, true)) {
            $errors[] = 'Invalid type. Valid: ' . implode(', ', self::VALID_TYPES);
        }
        if (isset($inputs['rarity']) && !in_array($inputs['rarity'], self::VALID_RARITIES, true)) {
            $errors[] = 'Invalid rarity. Valid: ' . implode(', ', self::VALID_RARITIES);
        }
        $lvl = (int)($inputs['level'] ?? 1);
        if ($lvl < 1 || $lvl > 100) {
            $errors[] = 'level must be 1-100';
        }
        return $errors;
    }

    public static function defaultTitle(array $inputs): string
    {
        $rarity = ucfirst($inputs['rarity'] ?? 'Item');
        $type   = ucfirst($inputs['type']   ?? '');
        $level  = (int)($inputs['level']    ?? 1);
        return "$rarity $type (ilvl $level)";
    }
}
