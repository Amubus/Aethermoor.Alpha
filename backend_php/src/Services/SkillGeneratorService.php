<?php
namespace Aethermoor\Services;

final class SkillGeneratorService
{
    private const VALID_DAMAGE_TYPES  = ['physical','fire','cold','lightning','shadow','holy','arcane'];
    private const VALID_COMBAT_STYLES = ['melee','ranged','spellcast','summon','aura','totem','trap'];

    public static function buildPrompt(array $inputs): array
    {
        $class       = $inputs['class']        ?? 'warrior';
        $theme       = $inputs['theme']        ?? 'combat';
        $level       = (int)($inputs['level']  ?? 10);
        $combatStyle = $inputs['combat_style'] ?? 'melee';
        $damageType  = $inputs['damage_type']  ?? 'physical';

        $system = 'You are a skill designer for a dark fantasy ARPG inspired by Diablo 2 and Path of Exile. '
                . 'Design balanced, thematic skills with clear scaling and interesting synergies. '
                . 'Respond ONLY with a valid JSON object. No prose before or after the JSON.';

        $user = "Generate a skill for Aethermoor:\n"
              . "- Class: $class\n"
              . "- Theme: $theme\n"
              . "- Unlock level: $level\n"
              . "- Combat style: $combatStyle\n"
              . "- Damage type: $damageType\n\n"
              . "Return exactly this JSON:\n"
              . json_encode([
                  'skill_key'           => 'snake_case unique key',
                  'name'                => 'Skill name',
                  'skill_type'          => 'active|passive|aura',
                  'class_key'           => $class,
                  'description'         => '2-3 sentence description of what the skill does',
                  'damage_type'         => $damageType,
                  'tags'                => ['tag1', 'tag2'],
                  'scaling'             => [
                      ['level' => 1,  'damage_pct' => 80,  'mana_cost' => 15, 'description' => 'Base'],
                      ['level' => 5,  'damage_pct' => 120, 'mana_cost' => 22, 'description' => '+20% dmg'],
                      ['level' => 10, 'damage_pct' => 170, 'mana_cost' => 30, 'description' => 'Enhanced'],
                      ['level' => 20, 'damage_pct' => 250, 'mana_cost' => 45, 'description' => 'Mastered'],
                  ],
                  'mana_cost'           => 20,
                  'cooldown_seconds'    => 0,
                  'range'               => 'melee|short|medium|long|self|aoe',
                  'balance_notes'       => 'Design rationale, when this skill shines, cooldown justification',
                  'synergies'           => ['skill_key_1', 'skill_key_2'],
                  'visual_prompt'       => 'Detailed visual/animation description for future asset generation',
              ], JSON_PRETTY_PRINT);

        return ['ok' => true, 'system_prompt' => $system, 'user_prompt' => $user];
    }

    public static function validate(array $inputs): array
    {
        $errors = [];
        if (isset($inputs['damage_type']) && !in_array($inputs['damage_type'], self::VALID_DAMAGE_TYPES, true)) {
            $errors[] = 'Invalid damage_type. Valid: ' . implode(', ', self::VALID_DAMAGE_TYPES);
        }
        if (isset($inputs['combat_style']) && !in_array($inputs['combat_style'], self::VALID_COMBAT_STYLES, true)) {
            $errors[] = 'Invalid combat_style. Valid: ' . implode(', ', self::VALID_COMBAT_STYLES);
        }
        $lvl = (int)($inputs['level'] ?? 1);
        if ($lvl < 1 || $lvl > 100) {
            $errors[] = 'level must be 1-100';
        }
        return $errors;
    }

    public static function defaultTitle(array $inputs): string
    {
        $class = ucfirst($inputs['class']        ?? 'Skill');
        $theme = ucfirst($inputs['theme']        ?? '');
        $style = ucfirst($inputs['combat_style'] ?? '');
        return "$class $theme $style Skill";
    }
}
