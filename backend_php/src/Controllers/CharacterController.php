<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Core\Validator;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Services\CharacterService;
use Aethermoor\Services\ContentService;

final class CharacterController
{
    /** GET /api/characters — list characters for the logged-in account. */
    public function index(Request $req, ?array $auth = null): void
    {
        $chars = CharacterRepository::listForAccount((int)$auth['account_id']);
        Response::ok(['characters' => array_map([self::class, 'present'], $chars)]);
    }

    /** POST /api/characters — create a character. */
    public function create(Request $req, ?array $auth = null): void
    {
        $classes = ContentService::classes();
        $classKeys = array_keys($classes);

        Validator::make($req->body)
            ->required('name')->string('name', 3, 24)
            ->pattern('name', '/^[A-Za-z0-9_]+$/', 'may contain only letters, numbers, underscore')
            ->required('class')->validate();

        $name = trim($req->input('name'));
        $classKey = $req->input('class');

        if ($classKeys && !in_array($classKey, $classKeys, true)) {
            Response::error('invalid_class', 'Unknown class', 422, ['available' => $classKeys]);
        }
        if (CharacterRepository::nameExists($name)) {
            Response::error('name_taken', 'Character name already taken', 409);
        }

        $stats = CharacterService::newCharacterStats($classKey);
        $payload = array_merge($stats, [
            'account_id' => (int)$auth['account_id'],
            'name' => $name,
            'zone_key' => 'ashfall_crossing',
            'pos_x' => 1024, 'pos_y' => 1024,
        ]);
        $id = CharacterRepository::create($payload);

        // Grant first 3 class skills and place them on the hotbar.
        $classSkills = $classes[$classKey]['class_skills'] ?? [];
        foreach (array_slice($classSkills, 0, 3) as $slot => $skillKey) {
            SkillRepository::learnSkill($id, $skillKey);
            SkillRepository::setHotbarSlot($id, $slot, $skillKey);
        }

        AuditRepository::log((int)$auth['account_id'], 'character.create', "character:$id",
            ['name' => $name, 'class' => $classKey], $req->ip());

        Response::ok(['character' => self::present(CharacterRepository::findById($id))], 201);
    }

    /** GET /api/characters/{id} */
    public function show(Request $req, ?array $auth = null): void
    {
        $char = self::owned($req, $auth);
        Response::ok(['character' => self::present($char, true)]);
    }

    /** POST /api/characters/{id}/save — persist position/vitals (server-validated). */
    public function save(Request $req, ?array $auth = null): void
    {
        $char = self::owned($req, $auth);
        $fields = [];
        foreach (['pos_x', 'pos_y'] as $f) {
            if ($req->input($f) !== null) {
                $fields[$f] = max(0, (int)$req->input($f));
            }
        }
        // Clamp hp/mana to max — never trust client values.
        if ($req->input('hp') !== null) {
            $fields['hp'] = max(0, min((int)$req->input('hp'), (int)$char['max_hp']));
        }
        if ($req->input('mana') !== null) {
            $fields['mana'] = max(0, min((int)$req->input('mana'), (int)$char['max_mana']));
        }
        CharacterRepository::save((int)$char['id'], $fields);
        Response::ok(['saved' => true, 'character' => self::present(CharacterRepository::findById((int)$char['id']), true)]);
    }

    /** DELETE /api/characters/{id} */
    public function delete(Request $req, ?array $auth = null): void
    {
        $char = self::owned($req, $auth);
        CharacterRepository::delete((int)$char['id'], (int)$auth['account_id']);
        AuditRepository::log((int)$auth['account_id'], 'character.delete', 'character:' . $char['id'], null, $req->ip());
        Response::ok(['deleted' => true]);
    }

    // ---- helpers ----

    private static function owned(Request $req, array $auth): array
    {
        $id = (int)($req->params['id'] ?? 0);
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }

    private static function present(array $c, bool $full = false): array
    {
        $base = [
            'id' => (int)$c['id'],
            'name' => $c['name'],
            'class' => $c['class_key'],
            'level' => (int)$c['level'],
            'experience' => (int)$c['experience'],
            'xp_to_next' => CharacterService::xpForNextLevel((int)$c['level']),
            'hp' => (int)$c['hp'], 'max_hp' => (int)$c['max_hp'],
            'mana' => (int)$c['mana'], 'max_mana' => (int)$c['max_mana'],
            'zone' => $c['zone_key'],
            'pos' => ['x' => (int)$c['pos_x'], 'y' => (int)$c['pos_y']],
            'gold' => (int)$c['gold'],
            'is_dead' => (bool)$c['is_dead'],
        ];
        if ($full) {
            $base['attributes'] = [
                'strength' => (int)$c['strength'],
                'dexterity' => (int)$c['dexterity'],
                'intelligence' => (int)$c['intelligence'],
                'vitality' => (int)$c['vitality'],
            ];
        }
        return $base;
    }
}
