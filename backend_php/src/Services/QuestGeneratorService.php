<?php
namespace Aethermoor\Services;

final class QuestGeneratorService
{
    private const VALID_TYPES   = ['retrieval','kill','escort','delivery','investigation','exploration','boss','chain'];
    private const VALID_THEMES  = ['betrayal','revenge','rescue','mystery','war','trade','artifact','religion','monster_hunt','dungeon'];

    public static function buildPrompt(array $inputs): array
    {
        $zone       = $inputs['zone']        ?? 'wilderness';
        $theme      = $inputs['theme']       ?? 'monster_hunt';
        $difficulty = $inputs['difficulty']  ?? 'normal';
        $minLevel   = (int)($inputs['level_min'] ?? 1);
        $maxLevel   = (int)($inputs['level_max'] ?? 10);
        $questType  = $inputs['quest_type']  ?? 'kill';
        $chainLen   = (int)($inputs['chain_length'] ?? 1);

        $system = 'You are a quest designer for a dark fantasy ARPG inspired by Diablo 2 and Path of Exile. '
                . 'Create engaging quests with clear objectives, meaningful rewards, and dark lore. '
                . 'Respond ONLY with a valid JSON object. No prose before or after the JSON.';

        $chainNote = $chainLen > 1
            ? "This is a chain of $chainLen quests. Include chain_quests array with $chainLen entries."
            : 'This is a standalone quest.';

        $user = "Generate a quest for Aethermoor:\n"
              . "- Zone: $zone\n"
              . "- Theme: $theme\n"
              . "- Type: $questType\n"
              . "- Level range: $minLevel-$maxLevel\n"
              . "- Difficulty: $difficulty\n"
              . "- $chainNote\n\n"
              . "Return exactly this JSON:\n"
              . json_encode([
                  'quest_key'      => 'snake_case unique key',
                  'title'          => 'Quest title',
                  'description'    => '3-5 sentence quest description with dark tone',
                  'quest_type'     => $questType,
                  'level_min'      => $minLevel,
                  'level_max'      => $maxLevel,
                  'zone_key'       => 'snake_case zone key',
                  'objectives'     => [
                      ['type' => 'kill|collect|escort|talk|explore', 'target' => 'target_key', 'count' => 1, 'description' => 'Objective description'],
                  ],
                  'rewards'        => ['xp' => 0, 'gold' => 0, 'items' => ['item_key']],
                  'start_dialogue' => 'What the questgiver says when handing out the quest',
                  'complete_dialogue' => 'What the questgiver says on completion',
                  'fail_dialogue'  => 'What happens if the player fails or gives up',
                  'lore'           => 'Background lore and world references',
                  'npc_references' => ['npc_key'],
                  'world_references' => ['zone_key or region_key'],
                  'chain_quests'   => $chainLen > 1 ? [['sequence' => 1, 'title' => '...', 'description' => '...']] : null,
              ], JSON_PRETTY_PRINT);

        return ['ok' => true, 'system_prompt' => $system, 'user_prompt' => $user];
    }

    public static function validate(array $inputs): array
    {
        $errors = [];
        $min = (int)($inputs['level_min'] ?? 1);
        $max = (int)($inputs['level_max'] ?? 1);
        if ($min > $max) {
            $errors[] = 'level_min must be <= level_max';
        }
        $len = (int)($inputs['chain_length'] ?? 1);
        if ($len < 1 || $len > 10) {
            $errors[] = 'chain_length must be 1-10';
        }
        return $errors;
    }

    public static function defaultTitle(array $inputs): string
    {
        $type  = ucfirst($inputs['quest_type'] ?? 'Quest');
        $theme = ucfirst($inputs['theme']      ?? '');
        $zone  = ucfirst($inputs['zone']       ?? '');
        return "$type: $theme" . ($zone ? " ($zone)" : '');
    }
}
