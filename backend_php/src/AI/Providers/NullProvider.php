<?php
namespace Aethermoor\AI\Providers;

use Aethermoor\AI\AIProviderInterface;
use Aethermoor\AI\AIRequest;
use Aethermoor\AI\AIResponse;

/**
 * Deterministic stub provider for testing and development.
 * Never calls any external API. Returns templated JSON responses
 * that exercise the full draft → review → approve → publish workflow.
 */
final class NullProvider implements AIProviderInterface
{
    public function providerKey(): string { return 'null'; }
    public function name(): string        { return 'Null Provider (Test Stub)'; }

    public function supportsCapability(string $capability): bool { return true; }

    public function resolveModel(AIRequest $request): string { return 'null-v1'; }

    public function generate(AIRequest $request): AIResponse
    {
        $text = $this->stubResponse($request->contentType, $request->mode);

        return new AIResponse(
            true, $this->providerKey(), 'null-v1',
            $text, null, null,
            strlen($request->userPrompt) / 4,
            strlen($text) / 4,
            0.0, 1,
            null, ['stub' => true, 'content_type' => $request->contentType]
        );
    }

    public function health(): array
    {
        return ['status' => 'healthy', 'latency_ms' => 0, 'detail' => 'Null provider always healthy'];
    }

    private function stubResponse(string $type, string $mode): string
    {
        if ($mode === 'image') {
            return json_encode(['image_url' => 'stub://null/placeholder.png']);
        }

        $stubs = [
            'npc' => [
                'name'              => 'Theron Ashvale',
                'race'              => 'Human',
                'role'              => 'Blacksmith',
                'biography'         => 'A grizzled veteran who turned his sword skills to the forge after a knee injury at the Battle of Crestfall.',
                'background'        => 'Born in Ironhold, apprenticed under the legendary smith Dorvin Coldstone. Served 12 years in the city guard.',
                'personality'       => 'Gruff but fair. Values hard work and despises cowardice.',
                'dialogue'          => [
                    ['trigger' => 'greeting', 'lines' => ["Another soul in need of a blade?", "What brings you to my forge?"]],
                    ['trigger' => 'quest', 'lines' => ["I could use a warrior of your caliber for a job."]],
                ],
                'quest_hooks'       => ['Stolen Ore: bandits raided his ore shipment — needs a retrieval', 'The Lost Apprentice: his student vanished in the mines'],
                'shop_suggestions'  => ['iron_sword', 'steel_axe', 'chain_mail', 'repair_kit'],
                'faction_alignment' => 'Iron Covenant',
                'world_notes'       => 'References the Battle of Crestfall; appears in Ironhold\'s market district',
            ],
            'quest' => [
                'quest_key'     => 'stub_quest_001',
                'title'         => 'The Stolen Shipment',
                'description'   => 'Bandits raided a merchant caravan near the Ashwood forest. Recover the stolen goods and deal with the bandit leader.',
                'level_range'   => [1, 5],
                'quest_type'    => 'retrieval',
                'objectives'    => [
                    ['type' => 'kill',    'target' => 'bandit_scout',  'count' => 3,  'description' => 'Defeat bandit scouts'],
                    ['type' => 'kill',    'target' => 'bandit_leader', 'count' => 1,  'description' => 'Defeat the bandit leader'],
                    ['type' => 'collect', 'target' => 'stolen_crate',  'count' => 5,  'description' => 'Recover stolen crates'],
                ],
                'rewards'       => ['xp' => 500, 'gold' => 150, 'items' => ['iron_sword']],
                'dialogue'      => ['start' => 'My goods were stolen! Please, you must help!', 'complete' => 'Thank you, brave adventurer!'],
                'lore'          => 'The bandits are rumored to be working for a mysterious figure known as the Shadow Hand.',
                'npc_references'=> ['theron_ashvale'],
                'world_references' => ['ashwood_forest', 'crossroads_zone'],
            ],
            'item' => [
                'template_key'  => 'stub_sword_001',
                'name'          => 'Ashwood Blade',
                'item_type'     => 'weapon',
                'equip_slot'    => 'main_hand',
                'level_req'     => 5,
                'rarity'        => 'magic',
                'base_stats'    => ['damage_min' => 18, 'damage_max' => 26, 'attack_speed' => 1.4],
                'affixes'       => [
                    ['type' => 'prefix', 'name' => 'Flaming',   'effect' => '+12 Fire Damage'],
                    ['type' => 'suffix', 'name' => 'of the Fox', 'effect' => '+8% Attack Speed'],
                ],
                'lore'          => 'Carved from the heartwood of an ancient ashwood tree, said to channel the spirit of the forest.',
                'drop_suggestions' => ['bandit_leader', 'forest_wraith'],
                'balance_notes' => 'DPS is 29.4 — appropriate for level 5-8 range. Consider reducing if early game feels too easy.',
                'vendor_value'  => 320,
            ],
            'skill' => [
                'skill_key'           => 'stub_skill_001',
                'name'                => 'Whirlwind Strike',
                'skill_type'          => 'active',
                'description'         => 'Spin rapidly, dealing weapon damage to all nearby enemies in a 3-meter radius.',
                'scaling'             => [
                    ['level' => 1, 'damage_pct' => 60,  'mana_cost' => 20],
                    ['level' => 5, 'damage_pct' => 100, 'mana_cost' => 30],
                    ['level' => 10,'damage_pct' => 150, 'mana_cost' => 45],
                ],
                'cooldown_seconds'    => 8,
                'mana_cost'           => 25,
                'damage_type'         => 'physical',
                'balance_notes'       => 'AoE capability warrants higher cost. Cooldown prevents spam. Good for melee builds.',
                'synergies'           => ['war_cry', 'berserker_rage'],
                'visual_prompt'       => 'Character spins with glowing weapon trails, dust clouds radiating outward',
            ],
            'lore' => [
                'lore_key'      => 'stub_lore_001',
                'title'         => 'The Founding of Ironhold',
                'lore_type'     => 'history',
                'content'       => 'In the third age of the realm, when darkness still clung to the mountain passes, a band of survivors from the Sundering Wars carved their home from solid rock. Led by Aldric the Unbroken, they named their fortress Ironhold — a promise to the world that here, at least, the light would not be extinguished...',
                'world_notes'   => 'References the Sundering Wars (pre-game history) and establishes Aldric as a founding figure.',
                'faction_notes' => 'The Iron Covenant traces its lineage directly to Aldric\'s original defenders.',
                'rumors'        => ["They say Aldric's tomb is hidden beneath the forge district.", "Some claim the original Ironhold blueprints contain a secret chamber."],
                'political'     => 'The current Lord-Mayor claims descent from Aldric, legitimising his rule.',
            ],
        ];

        $stub = $stubs[$type] ?? ['content' => "Stub response for content type '$type'", 'generated_by' => 'null-provider'];
        return json_encode($stub, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }
}
