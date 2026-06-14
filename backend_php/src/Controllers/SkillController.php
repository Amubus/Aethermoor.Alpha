<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Core\Validator;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\WorldRepository;
use Aethermoor\Repositories\InstanceRepository;
use Aethermoor\Services\SkillService;
use Aethermoor\Services\MonsterAIService;
use Aethermoor\Services\CharacterService;
use Aethermoor\Services\CombatService;
use Aethermoor\Services\LootEngine;

/**
 * Skill Execution API. All endpoints require auth.
 *
 * POST /api/combat/skill          — Use a skill in combat
 * GET  /api/characters/{id}/skills — List known skills with cooldowns
 * POST /api/characters/{id}/skills/learn — Learn a skill from a template
 * GET  /api/characters/{id}/hotbar — Get hotbar layout
 * PUT  /api/characters/{id}/hotbar/{slot} — Set hotbar slot
 * DELETE /api/characters/{id}/hotbar/{slot} — Clear hotbar slot
 */
final class SkillController
{
    /**
     * POST /api/combat/skill
     * {character_id, skill_key, target_spawn_id?, instance_id?, target_type?}
     *
     * target_type: world | instance
     */
    public function useSkill(Request $req, ?array $auth = null): void
    {
        $char = $this->ownedChar($req->input('character_id'), $auth);

        if ((int)$char['is_dead']) {
            Response::error('character_dead', 'You are dead — respawn first', 409);
        }

        $skillKey   = (string)$req->input('skill_key');
        $spawnId    = (int)$req->input('target_spawn_id', 0);
        $instanceId = (int)$req->input('instance_id', 0);
        $targetType = $req->input('target_type', 'world');

        // Load target spawn (optional — some skills are self-targeting)
        $target  = null;
        $targets = [];
        if ($spawnId > 0) {
            $target = $instanceId > 0
                ? InstanceRepository::spawn($spawnId)
                : WorldRepository::spawn($spawnId);
            if (!$target) {
                Response::error('invalid_target', 'Target not found', 409);
            }
            if (!(int)$target['is_alive']) {
                Response::error('target_dead', 'Target is already dead', 409);
            }
            // Verify same zone (or same instance)
            if ($instanceId > 0) {
                if ((int)$target['instance_id'] !== $instanceId) {
                    Response::error('wrong_instance', 'Target is not in your instance', 409);
                }
            } else {
                if ($target['zone_key'] !== $char['zone_key']) {
                    Response::error('wrong_zone', 'Target is not in your zone', 409);
                }
            }
        }

        // AoE: collect alive monsters in zone as additional targets
        $data = SkillRepository::characterSkill((int)$char['id'], $skillKey);
        if ($data) {
            $skillData = is_string($data['data']) ? json_decode($data['data'], true) : ($data['data'] ?? []);
            $tags = (array)($skillData['tags'] ?? []);
            if (in_array('aoe', $tags, true)) {
                $targets = $instanceId > 0
                    ? InstanceRepository::aliveSpawns($instanceId)
                    : WorldRepository::aliveSpawns($char['zone_key']);
                // Limit AoE to 8 targets
                $targets = array_slice($targets, 0, 8);
            }
        }

        $result = SkillService::use($char, $skillKey, $target, $targets);

        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422,
                array_diff_key($result, ['ok' => 1, 'error' => 1, 'message' => 1]));
        }

        // Record threat and process kill rewards for each hit target
        $killRewards = [];
        foreach ($result['result']['effects'] as $eff) {
            if (!empty($eff['target_spawn_id']) && !empty($eff['damage'])) {
                MonsterAIService::addThreat(
                    (int)$eff['target_spawn_id'],
                    (int)$char['id'],
                    (int)$eff['damage'],
                    $instanceId > 0
                );
            }
            // Grant XP/loot for single-target skill kills (target has full spawn template data).
            if (!empty($eff['killed']) && $instanceId === 0 && $target && (int)$eff['target_spawn_id'] === (int)$target['id']) {
                $reward   = CombatService::killReward($target);
                $progress = CharacterService::grantExperience($char, $reward['xp']);
                $fields   = $progress['fields'];
                $fields['gold'] = (int)$char['gold'] + $reward['gold'];
                CharacterRepository::save((int)$char['id'], $fields);
                $lootTable = is_string($target['loot_table'] ?? null) ? json_decode($target['loot_table'], true) : ($target['loot_table'] ?? []);
                $specs  = LootEngine::rollDrops($lootTable ?? [], (int)$char['level']);
                $looted = LootEngine::createAndGrant($specs, (int)$char['id']);
                $char   = CharacterRepository::findOwned((int)$char['id'], (int)$auth['account_id']); // refresh
                $killRewards[] = [
                    'xp_gained'     => $reward['xp'],
                    'gold_gained'   => $reward['gold'],
                    'levels_gained' => $progress['levels_gained'],
                    'loot'          => $looted,
                ];
            }
        }

        $output = $result['result'];
        if ($killRewards) {
            $output['kill_rewards'] = $killRewards;
        }
        Response::ok($output);
    }

    /** GET /api/characters/{id}/skills — list known skills with cooldown status. */
    public function listSkills(Request $req, ?array $auth = null): void
    {
        $char   = $this->ownedByParam($req, $auth);
        $skills = SkillRepository::characterSkills((int)$char['id']);
        $cds    = SkillRepository::activeCooldowns((int)$char['id']);
        $cdMap  = array_column($cds, 'ready_at', 'skill_key');

        $out = array_map(function ($s) use ($cdMap) {
            $d = is_string($s['data']) ? json_decode($s['data'], true) : ($s['data'] ?? []);
            return [
                'skill_key'    => $s['skill_key'],
                'name'         => $s['name'],
                'level'        => (int)$s['level'],
                'skill_type'   => $s['skill_type'],
                'mana_cost'    => $d['mana_cost'] ?? 0,
                'cooldown'     => $d['cooldown'] ?? 0,
                'tags'         => $d['tags'] ?? [],
                'on_cooldown'  => isset($cdMap[$s['skill_key']]),
                'ready_at'     => $cdMap[$s['skill_key']] ?? null,
            ];
        }, $skills);

        Response::ok(['skills' => $out, 'hotbar' => SkillRepository::hotbar((int)$char['id'])]);
    }

    /** POST /api/characters/{id}/skills/learn {skill_key} */
    public function learnSkill(Request $req, ?array $auth = null): void
    {
        $char     = $this->ownedByParam($req, $auth);
        $skillKey = (string)$req->input('skill_key');
        if (!SkillRepository::template($skillKey)) {
            Response::error('skill_not_found', "Unknown skill: $skillKey", 404);
        }
        SkillRepository::learnSkill((int)$char['id'], $skillKey);
        Response::ok(['learned' => $skillKey]);
    }

    /** GET /api/characters/{id}/hotbar */
    public function getHotbar(Request $req, ?array $auth = null): void
    {
        $char = $this->ownedByParam($req, $auth);
        Response::ok(['hotbar' => SkillRepository::hotbar((int)$char['id'])]);
    }

    /** PUT /api/characters/{id}/hotbar/{slot} {skill_key} */
    public function setHotbarSlot(Request $req, ?array $auth = null): void
    {
        $char     = $this->ownedByParam($req, $auth);
        $slot     = (int)($req->params['slot'] ?? 0);
        $skillKey = (string)$req->input('skill_key');
        if ($slot < 0 || $slot > 9) {
            Response::error('invalid_slot', 'Hotbar slot must be 0–9', 422);
        }
        if (!SkillRepository::characterSkill((int)$char['id'], $skillKey)) {
            Response::error('skill_not_known', 'You do not know this skill', 409);
        }
        SkillRepository::setHotbarSlot((int)$char['id'], $slot, $skillKey);
        Response::ok(['slot' => $slot, 'skill_key' => $skillKey]);
    }

    /** DELETE /api/characters/{id}/hotbar/{slot} */
    public function clearHotbarSlot(Request $req, ?array $auth = null): void
    {
        $char = $this->ownedByParam($req, $auth);
        $slot = (int)($req->params['slot'] ?? 0);
        if ($slot < 0 || $slot > 9) {
            Response::error('invalid_slot', 'Hotbar slot must be 0–9', 422);
        }
        SkillRepository::clearHotbarSlot((int)$char['id'], $slot);
        Response::ok(['cleared' => $slot]);
    }

    // -------------------------------------------------------------------------

    private function ownedChar($characterId, ?array $auth): array
    {
        $char = CharacterRepository::findOwned((int)$characterId, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }

    private function ownedByParam(Request $req, ?array $auth): array
    {
        $id   = (int)($req->params['id'] ?? 0);
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
