<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\NpcBuilderRepository;

/** NPC, dialogue, shop, and faction management for the NPC builder. */
final class NpcBuilderService
{
    private const NPC_TYPES   = ['generic', 'vendor', 'quest_giver', 'guard', 'trainer', 'banker'];
    private const VALID_STATUS = ['draft', 'review', 'approved', 'published', 'archived'];

    // ─── NPC ─────────────────────────────────────────────────────────────────

    public static function createNpc(array $data, int $actorId): array
    {
        if (empty($data['npc_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'npc_key and name are required');
        }
        if (NpcBuilderRepository::findNpc($data['npc_key'])) {
            return self::err('duplicate_key', "NPC '{$data['npc_key']}' already exists");
        }
        if (isset($data['npc_type']) && !in_array($data['npc_type'], self::NPC_TYPES, true)) {
            return self::err('invalid_npc_type', 'Valid types: ' . implode(', ', self::NPC_TYPES));
        }
        $id = NpcBuilderRepository::createNpc($data);
        ContentVersioningService::draft('npc', $data['npc_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'npc.create', $data['npc_key'], ['id' => $id], '');
        return ['ok' => true, 'npc' => NpcBuilderRepository::findNpc($data['npc_key'])];
    }

    public static function updateNpc(string $npcKey, array $data, int $actorId): array
    {
        if (!NpcBuilderRepository::findNpc($npcKey)) {
            return self::err('not_found', "NPC '$npcKey' not found");
        }
        NpcBuilderRepository::updateNpc($npcKey, $data);
        AuditRepository::log($actorId, 'npc.update', $npcKey, $data, '');
        return ['ok' => true, 'npc' => NpcBuilderRepository::findNpc($npcKey)];
    }

    public static function deleteNpc(string $npcKey, int $actorId): array
    {
        if (!NpcBuilderRepository::findNpc($npcKey)) {
            return self::err('not_found', "NPC '$npcKey' not found");
        }
        NpcBuilderRepository::deleteNpc($npcKey);
        AuditRepository::log($actorId, 'npc.delete', $npcKey, [], '');
        return ['ok' => true, 'deleted' => $npcKey];
    }

    public static function publishNpc(string $npcKey, int $actorId): array
    {
        $npc = NpcBuilderRepository::findNpc($npcKey);
        if (!$npc) {
            return self::err('not_found', "NPC '$npcKey' not found");
        }
        NpcBuilderRepository::updateNpc($npcKey, ['status' => 'published']);
        AuditRepository::log($actorId, 'npc.publish', $npcKey, [], '');
        return ['ok' => true, 'npc' => NpcBuilderRepository::findNpc($npcKey)];
    }

    // ─── Dialogue ─────────────────────────────────────────────────────────────

    public static function createDialogue(array $data, int $actorId): array
    {
        if (empty($data['dialogue_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'dialogue_key and name are required');
        }
        if (NpcBuilderRepository::findDialogue($data['dialogue_key'])) {
            return self::err('duplicate_key', "Dialogue '{$data['dialogue_key']}' already exists");
        }
        $id = NpcBuilderRepository::createDialogue($data);
        AuditRepository::log($actorId, 'dialogue.create', $data['dialogue_key'], ['id' => $id], '');
        return ['ok' => true, 'dialogue' => NpcBuilderRepository::findDialogue($data['dialogue_key'])];
    }

    public static function updateDialogue(string $dialogueKey, array $data, int $actorId): array
    {
        if (!NpcBuilderRepository::findDialogue($dialogueKey)) {
            return self::err('not_found', "Dialogue '$dialogueKey' not found");
        }
        NpcBuilderRepository::updateDialogue($dialogueKey, $data);
        AuditRepository::log($actorId, 'dialogue.update', $dialogueKey, [], '');
        return ['ok' => true, 'dialogue' => NpcBuilderRepository::findDialogue($dialogueKey)];
    }

    public static function deleteDialogue(string $dialogueKey, int $actorId): array
    {
        if (!NpcBuilderRepository::findDialogue($dialogueKey)) {
            return self::err('not_found', "Dialogue '$dialogueKey' not found");
        }
        NpcBuilderRepository::deleteDialogue($dialogueKey);
        AuditRepository::log($actorId, 'dialogue.delete', $dialogueKey, [], '');
        return ['ok' => true, 'deleted' => $dialogueKey];
    }

    // ─── Shop ─────────────────────────────────────────────────────────────────

    public static function createShop(array $data, int $actorId): array
    {
        if (empty($data['shop_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'shop_key and name are required');
        }
        if (NpcBuilderRepository::findShop($data['shop_key'])) {
            return self::err('duplicate_key', "Shop '{$data['shop_key']}' already exists");
        }
        $id = NpcBuilderRepository::createShop($data);
        AuditRepository::log($actorId, 'shop.create', $data['shop_key'], ['id' => $id], '');
        return ['ok' => true, 'shop' => NpcBuilderRepository::findShop($data['shop_key'])];
    }

    public static function updateShop(string $shopKey, array $data, int $actorId): array
    {
        if (!NpcBuilderRepository::findShop($shopKey)) {
            return self::err('not_found', "Shop '$shopKey' not found");
        }
        NpcBuilderRepository::updateShop($shopKey, $data);
        AuditRepository::log($actorId, 'shop.update', $shopKey, $data, '');
        return ['ok' => true, 'shop' => NpcBuilderRepository::findShop($shopKey)];
    }

    public static function deleteShop(string $shopKey, int $actorId): array
    {
        if (!NpcBuilderRepository::findShop($shopKey)) {
            return self::err('not_found', "Shop '$shopKey' not found");
        }
        NpcBuilderRepository::deleteShop($shopKey);
        AuditRepository::log($actorId, 'shop.delete', $shopKey, [], '');
        return ['ok' => true, 'deleted' => $shopKey];
    }

    public static function addShopItem(string $shopKey, array $data, int $actorId): array
    {
        if (!NpcBuilderRepository::findShop($shopKey)) {
            return self::err('not_found', "Shop '$shopKey' not found");
        }
        if (empty($data['template_key'])) {
            return self::err('validation_failed', 'template_key is required');
        }
        if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$data['template_key']])) {
            return self::err('not_found', "Item template '{$data['template_key']}' not found");
        }
        NpcBuilderRepository::addShopItem(
            $shopKey, $data['template_key'],
            (int)($data['buy_price'] ?? 0), (int)($data['sell_price'] ?? 0),
            isset($data['stock_qty']) ? (int)$data['stock_qty'] : null,
            (int)($data['sort_order'] ?? 0)
        );
        AuditRepository::log($actorId, 'shop.item.add', $shopKey, ['template_key' => $data['template_key']], '');
        return ['ok' => true, 'shop' => NpcBuilderRepository::findShop($shopKey)];
    }

    public static function removeShopItem(string $shopKey, string $templateKey, int $actorId): array
    {
        NpcBuilderRepository::removeShopItem($shopKey, $templateKey);
        AuditRepository::log($actorId, 'shop.item.remove', $shopKey, ['template_key' => $templateKey], '');
        return ['ok' => true, 'shop' => NpcBuilderRepository::findShop($shopKey)];
    }

    // ─── Factions ─────────────────────────────────────────────────────────────

    public static function createFaction(array $data, int $actorId): array
    {
        if (empty($data['faction_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'faction_key and name are required');
        }
        if (NpcBuilderRepository::findFaction($data['faction_key'])) {
            return self::err('duplicate_key', "Faction '{$data['faction_key']}' already exists");
        }
        $id = NpcBuilderRepository::createFaction($data);
        AuditRepository::log($actorId, 'faction.create', $data['faction_key'], ['id' => $id], '');
        return ['ok' => true, 'faction' => NpcBuilderRepository::findFaction($data['faction_key'])];
    }

    public static function updateFaction(string $factionKey, array $data, int $actorId): array
    {
        if (!NpcBuilderRepository::findFaction($factionKey)) {
            return self::err('not_found', "Faction '$factionKey' not found");
        }
        NpcBuilderRepository::updateFaction($factionKey, $data);
        AuditRepository::log($actorId, 'faction.update', $factionKey, $data, '');
        return ['ok' => true, 'faction' => NpcBuilderRepository::findFaction($factionKey)];
    }

    public static function deleteFaction(string $factionKey, int $actorId): array
    {
        if (!NpcBuilderRepository::findFaction($factionKey)) {
            return self::err('not_found', "Faction '$factionKey' not found");
        }
        NpcBuilderRepository::deleteFaction($factionKey);
        AuditRepository::log($actorId, 'faction.delete', $factionKey, [], '');
        return ['ok' => true, 'deleted' => $factionKey];
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
