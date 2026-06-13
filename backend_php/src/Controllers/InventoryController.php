<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;

final class InventoryController
{
    /** GET /api/characters/{id}/inventory */
    public function index(Request $req, ?array $auth = null): void
    {
        $char = self::owned($req, $auth);
        Response::ok([
            'inventory' => ItemRepository::inventory((int)$char['id']),
            'equipment' => ItemRepository::equipment((int)$char['id']),
        ]);
    }

    /** POST /api/inventory/equip {character_id, item_id} */
    public function equip(Request $req, ?array $auth = null): void
    {
        $char = self::ownedByBody($req, $auth);
        $itemId = (int)$req->input('item_id');

        // The item must be in this character's backpack.
        if (!ItemRepository::inventorySlotOfItem((int)$char['id'], $itemId)) {
            Response::error('item_not_in_bag', 'Item is not in your inventory', 409);
        }
        $item = ItemRepository::instance($itemId);
        if (!$item || empty($item['equip_slot'])) {
            Response::error('not_equippable', 'This item cannot be equipped', 422);
        }
        if ((int)$char['level'] < (int)$item['level_req']) {
            Response::error('level_too_low', 'Your level is too low for this item', 409,
                ['required' => (int)$item['level_req']]);
        }

        ItemRepository::equip((int)$char['id'], $itemId, $item['equip_slot']);
        Response::ok([
            'equipped' => ['item_id' => $itemId, 'slot' => $item['equip_slot']],
            'equipment' => ItemRepository::equipment((int)$char['id']),
        ]);
    }

    /** POST /api/inventory/unequip {character_id, slot} */
    public function unequip(Request $req, ?array $auth = null): void
    {
        $char = self::ownedByBody($req, $auth);
        $slot = (string)$req->input('slot');
        if (!ItemRepository::unequip((int)$char['id'], $slot)) {
            Response::error('nothing_equipped', 'Nothing equipped in that slot', 409);
        }
        Response::ok([
            'unequipped' => $slot,
            'inventory' => ItemRepository::inventory((int)$char['id']),
            'equipment' => ItemRepository::equipment((int)$char['id']),
        ]);
    }

    private static function owned(Request $req, array $auth): array
    {
        $id = (int)($req->params['id'] ?? 0);
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }

    private static function ownedByBody(Request $req, array $auth): array
    {
        $id = (int)$req->input('character_id');
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
