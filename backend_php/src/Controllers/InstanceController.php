<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\InstanceRepository;
use Aethermoor\Repositories\PartyRepository;
use Aethermoor\Services\InstanceService;
use Aethermoor\Services\EntityService;

/**
 * Instance system endpoints. All require auth.
 *
 * POST   /api/instance/enter     — Create or join an instance
 * GET    /api/instance/{id}      — Get instance state (entities snapshot)
 * POST   /api/instance/{id}/attack — Attack a monster in an instance
 * POST   /api/instance/{id}/exit  — Leave the instance (return to zone)
 * DELETE /api/instance/{id}       — Admin force-expire an instance
 */
final class InstanceController
{
    /**
     * POST /api/instance/enter
     * {character_id, zone_key, instance_type?}
     *
     * Creates a new instance or returns the party's existing one.
     */
    public function enter(Request $req, ?array $auth = null): void
    {
        $char     = $this->myChar($req, $auth);
        $zoneKey  = (string)$req->input('zone_key');
        $type     = (string)($req->input('instance_type') ?? 'dungeon');

        if (empty($zoneKey)) {
            Response::error('missing_field', 'zone_key is required', 422);
        }

        // Determine party affiliation
        $party   = PartyRepository::findCharacterParty((int)$char['id']);
        $partyId = $party ? (int)$party['id'] : null;

        $result = InstanceService::enter((int)$char['id'], $zoneKey, $partyId, $type);

        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }

        Response::ok([
            'instance' => $result['instance'],
            'entities' => EntityService::snapshot($zoneKey, (int)$result['instance']['id']),
            'reused'   => $result['reused'] ?? false,
        ], $result['reused'] ? 200 : 201);
    }

    /**
     * GET /api/instance/{id}?character_id=N
     * Returns the current entity snapshot of the instance.
     */
    public function show(Request $req, ?array $auth = null): void
    {
        $char       = $this->myChar($req, $auth);
        $instanceId = (int)($req->params['id'] ?? 0);
        $instance   = InstanceRepository::findActive($instanceId);
        if (!$instance) {
            Response::error('not_found', 'Instance not found or expired', 404);
        }

        $spawns  = InstanceRepository::aliveSpawns($instanceId);
        $bossAlive = InstanceRepository::bossAlive($instanceId);
        Response::ok([
            'instance'    => $instance,
            'entities'    => EntityService::snapshot($instance['zone_key'], $instanceId),
            'boss_alive'  => $bossAlive,
            'boss_killed' => (bool)$instance['boss_killed'],
        ]);
    }

    /**
     * POST /api/instance/{id}/attack
     * {character_id, spawn_id}
     */
    public function attack(Request $req, ?array $auth = null): void
    {
        $char       = $this->myChar($req, $auth);
        $instanceId = (int)($req->params['id'] ?? 0);
        $spawnId    = (int)$req->input('spawn_id');

        if ((int)$char['is_dead']) {
            Response::error('character_dead', 'You are dead — respawn first', 409);
        }

        $result = InstanceService::attack($char, $instanceId, $spawnId);
        if (!$result['ok']) {
            $status = ($result['error'] === 'instance_not_found') ? 404 : 409;
            Response::error($result['error'], $result['message'], $status);
        }
        Response::ok($result['result']);
    }

    /**
     * POST /api/instance/{id}/exit
     * {character_id}
     * Moves the character back to the zone entrance (no instance state changes).
     */
    public function exitInstance(Request $req, ?array $auth = null): void
    {
        $char       = $this->myChar($req, $auth);
        $instanceId = (int)($req->params['id'] ?? 0);
        $instance   = InstanceRepository::findActive($instanceId);
        if (!$instance) {
            Response::error('not_found', 'Instance not found', 404);
        }
        // Move character to the zone's entrance coordinates
        CharacterRepository::save((int)$char['id'], [
            'zone_key' => $instance['zone_key'],
            'pos_x'    => 50,
            'pos_y'    => 50,
        ]);
        Response::ok(['exited' => true, 'zone_key' => $instance['zone_key']]);
    }

    // -------------------------------------------------------------------------

    private function myChar(Request $req, ?array $auth): array
    {
        $id = (int)($req->input('character_id') ?? 0);
        if (!$id) {
            $id = (int)($req->params['character_id'] ?? 0);
        }
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
