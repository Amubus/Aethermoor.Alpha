<?php
use Aethermoor\Services\CombatService;
use Aethermoor\Tests\Assert;

return [
    [
        'name' => 'seeded attack is deterministic',
        'test' => function () {
            $a = ['damage' => 10, 'strength' => 10, 'dexterity' => 5];
            $d = ['armor' => 5, 'hp' => 100];
            $r1 = CombatService::resolveAttack($a, $d, ['seed' => 42]);
            $r2 = CombatService::resolveAttack($a, $d, ['seed' => 42]);
            Assert::equals($r1['damage'], $r2['damage'], 'same seed -> same damage');
        },
    ],
    [
        'name' => 'more armor reduces damage',
        'test' => function () {
            $a = ['damage' => 50, 'strength' => 0, 'dexterity' => 0];
            $low  = CombatService::resolveAttack($a, ['armor' => 0,   'hp' => 999], ['seed' => 7]);
            $high = CombatService::resolveAttack($a, ['armor' => 500, 'hp' => 999], ['seed' => 7]);
            Assert::less($high['damage'], $low['damage'], 'armor mitigates');
        },
    ],
    [
        'name' => 'crit bonus forces a critical and raises damage',
        'test' => function () {
            $base = CombatService::resolveAttack(
                ['damage' => 20, 'strength' => 0, 'dexterity' => 0, 'crit_bonus' => -1.0],
                ['armor' => 0, 'hp' => 999], ['seed' => 3]
            );
            $crit = CombatService::resolveAttack(
                ['damage' => 20, 'strength' => 0, 'dexterity' => 0, 'crit_bonus' => 1.0],
                ['armor' => 0, 'hp' => 999], ['seed' => 3]
            );
            Assert::true($crit['crit'], 'crit_bonus=1 guarantees crit');
            Assert::greater($crit['damage'], $base['damage'], 'crit deals more');
        },
    ],
    [
        'name' => 'lethal damage marks killed',
        'test' => function () {
            $r = CombatService::resolveAttack(
                ['damage' => 1000, 'strength' => 50, 'dexterity' => 0],
                ['armor' => 0, 'hp' => 10], ['seed' => 1]
            );
            Assert::true($r['killed'], 'target should die');
            Assert::equals(0, $r['defender_hp'], 'hp floored at 0');
        },
    ],
    [
        'name' => 'kill reward returns template xp',
        'test' => function () {
            $rw = CombatService::killReward(['xp_reward' => 25, 'gold_min' => 2, 'gold_max' => 8], 11);
            Assert::equals(25, $rw['xp'], 'xp from template');
            Assert::true($rw['gold'] >= 2 && $rw['gold'] <= 8, 'gold within range');
        },
    ],
    [
        'name' => 'damage never below 1',
        'test' => function () {
            $r = CombatService::resolveAttack(
                ['damage' => 1, 'strength' => 0, 'dexterity' => 0],
                ['armor' => 100000, 'hp' => 50], ['seed' => 99]
            );
            Assert::greater($r['damage'], 0, 'minimum 1 damage');
        },
    ],
];
