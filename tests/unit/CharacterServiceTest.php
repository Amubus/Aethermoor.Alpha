<?php
use Aethermoor\Services\CharacterService;
use Aethermoor\Tests\Assert;

return [
    [
        'name' => 'xp curve is monotonically increasing',
        'test' => function () {
            for ($l = 1; $l < 20; $l++) {
                Assert::greater(
                    CharacterService::xpForNextLevel($l + 1),
                    CharacterService::xpForNextLevel($l),
                    "level $l curve"
                );
            }
        },
    ],
    [
        'name' => 'max hp scales with vitality and level',
        'test' => function () {
            Assert::greater(CharacterService::maxHp(20, 1), CharacterService::maxHp(10, 1), 'vitality');
            Assert::greater(CharacterService::maxHp(10, 5), CharacterService::maxHp(10, 1), 'level');
        },
    ],
    [
        'name' => 'new character starts at full hp/mana',
        'test' => function () {
            $s = CharacterService::newCharacterStats('warrior');
            Assert::equals($s['max_hp'], $s['hp'], 'hp == max_hp');
            Assert::equals($s['max_mana'], $s['mana'], 'mana == max_mana');
        },
    ],
    [
        'name' => 'enough xp produces a level up and refills hp',
        'test' => function () {
            $char = [
                'level' => 1, 'experience' => 0,
                'strength' => 10, 'dexterity' => 10, 'intelligence' => 10, 'vitality' => 10,
                'hp' => 10, 'mana' => 5,
            ];
            $need = CharacterService::xpForNextLevel(1);
            $res = CharacterService::grantExperience($char, $need + 5);
            Assert::equals(2, $res['fields']['level'], 'leveled to 2');
            Assert::greater($res['levels_gained'], 0, 'levels gained');
            Assert::equals($res['fields']['max_hp'], $res['fields']['hp'], 'hp refilled on level up');
        },
    ],
    [
        'name' => 'insufficient xp does not level up',
        'test' => function () {
            $char = [
                'level' => 5, 'experience' => 0,
                'strength' => 10, 'dexterity' => 10, 'intelligence' => 10, 'vitality' => 10,
                'hp' => 80, 'mana' => 30,
            ];
            $res = CharacterService::grantExperience($char, 1);
            Assert::equals(5, $res['fields']['level'], 'still level 5');
            Assert::equals(0, $res['levels_gained'], 'no levels');
            Assert::equals(80, $res['fields']['hp'], 'hp unchanged');
        },
    ],
    [
        'name' => 'combat stats aggregate equipped gear',
        'test' => function () {
            $char = ['strength' => 10, 'dexterity' => 8];
            $equipment = [
                ['base_stats' => json_encode(['damage' => 5, 'armor' => 3]), 'rolled_stats' => null],
                ['base_stats' => json_encode(['armor' => 2, 'strength' => 4]), 'rolled_stats' => null],
            ];
            $s = CharacterService::combatStats($char, $equipment);
            Assert::equals(7, $s['damage'], 'bare 2 + weapon 5');
            Assert::equals(5, $s['armor'], 'armor 3 + 2');
            Assert::equals(14, $s['strength'], 'str 10 + 4 from gear');
        },
    ],
];
