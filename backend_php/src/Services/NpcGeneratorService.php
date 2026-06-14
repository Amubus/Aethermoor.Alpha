<?php
namespace Aethermoor\Services;

/**
 * Builds prompts for NPC generation and validates returned data.
 * Does NOT call the AI provider — that is AIAuditService's job.
 */
final class NpcGeneratorService
{
    private const VALID_RACES       = ['human','elf','dwarf','orc','halfling','gnome','tiefling','dragonborn','undead','demon','angel','beast'];
    private const VALID_ROLES       = ['merchant','blacksmith','innkeeper','questgiver','guard','healer','mage','thief','noble','scholar','soldier','priest'];
    private const VALID_PERSONALITIES = ['aggressive','friendly','neutral','mysterious','cowardly','brave','greedy','generous','paranoid','jovial'];

    public static function buildPrompt(array $inputs): array
    {
        $race        = $inputs['race']        ?? 'human';
        $region      = $inputs['region']      ?? 'unknown region';
        $role        = $inputs['role']        ?? 'merchant';
        $personality = $inputs['personality'] ?? 'neutral';
        $faction     = $inputs['faction']     ?? null;
        $theme       = $inputs['theme']       ?? null;
        $difficulty  = $inputs['difficulty']  ?? 'normal';

        $system = 'You are a creative writer for a dark fantasy ARPG inspired by Diablo 2 and Path of Exile. '
                . 'Generate an NPC with a compelling backstory and rich characterization. '
                . 'Respond ONLY with a valid JSON object. No prose before or after the JSON.';

        $user = "Generate an NPC for Aethermoor with these parameters:\n"
              . "- Race: $race\n"
              . "- Region: $region\n"
              . "- Role: $role\n"
              . "- Personality: $personality\n"
              . ($faction  ? "- Faction: $faction\n" : '')
              . ($theme    ? "- Theme: $theme\n"    : '')
              . "- Tone: dark, gritty, battle-scarred world\n\n"
              . "Return exactly this JSON structure:\n"
              . json_encode([
                  'name'              => 'string — NPC full name',
                  'race'              => 'string',
                  'role'              => 'string',
                  'biography'         => 'string — 2-4 sentences, rich backstory',
                  'background'        => 'string — history, origin, what drove them to their current life',
                  'personality'       => 'string — how they behave, speak, what they value and fear',
                  'dialogue'          => [['trigger' => 'greeting|quest|buy|sell|idle', 'lines' => ['line1','line2']]],
                  'quest_hooks'       => ['hook1: short description', 'hook2: short description'],
                  'shop_suggestions'  => ['item_key_1', 'item_key_2'],
                  'faction_alignment' => 'string or null',
                  'world_notes'       => 'string — world lore references, zone placement hints',
              ], JSON_PRETTY_PRINT);

        return ['ok' => true, 'system_prompt' => $system, 'user_prompt' => $user];
    }

    public static function validate(array $inputs): array
    {
        $errors = [];
        if (isset($inputs['race']) && !in_array(strtolower($inputs['race']), self::VALID_RACES, true)) {
            $errors[] = 'Invalid race. Valid: ' . implode(', ', self::VALID_RACES);
        }
        if (isset($inputs['role']) && !in_array(strtolower($inputs['role']), self::VALID_ROLES, true)) {
            // Non-fatal — custom roles are allowed
        }
        if (isset($inputs['personality']) && !in_array(strtolower($inputs['personality']), self::VALID_PERSONALITIES, true)) {
            // Non-fatal — custom personalities are allowed
        }
        return $errors;
    }

    public static function defaultTitle(array $inputs): string
    {
        $race = ucfirst($inputs['race'] ?? 'NPC');
        $role = ucfirst($inputs['role'] ?? 'Character');
        $region = ucfirst($inputs['region'] ?? '');
        return "$race $role" . ($region ? " of $region" : '');
    }
}
