<?php
use Aethermoor\Services\LootService;
use Aethermoor\Tests\Assert;

return [
    [
        'name' => 'guaranteed drop (chance 1.0) always drops',
        'test' => function () {
            $drops = LootService::roll([['template_key' => 'sword_iron', 'chance' => 1.0]], 5);
            Assert::equals(['sword_iron'], $drops, 'always drops at chance 1');
        },
    ],
    [
        'name' => 'impossible drop (chance 0) never drops',
        'test' => function () {
            $drops = LootService::roll([['template_key' => 'sword_iron', 'chance' => 0.0]], 5);
            Assert::equals([], $drops, 'never drops at chance 0');
        },
    ],
    [
        'name' => 'seeded roll is deterministic',
        'test' => function () {
            $table = [
                ['template_key' => 'a', 'chance' => 0.5],
                ['template_key' => 'b', 'chance' => 0.5],
            ];
            $r1 = LootService::roll($table, 123);
            $r2 = LootService::roll($table, 123);
            Assert::equals($r1, $r2, 'same seed -> same drops');
        },
    ],
    [
        'name' => 'empty / null table yields no drops',
        'test' => function () {
            Assert::equals([], LootService::roll(null, 1), 'null table');
            Assert::equals([], LootService::roll([], 1), 'empty table');
        },
    ],
];
