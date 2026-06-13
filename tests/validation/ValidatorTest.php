<?php
use Aethermoor\Core\Validator;
use Aethermoor\Tests\Assert;

return [
    [
        'name' => 'required catches missing field',
        'test' => function () {
            $v = Validator::make([])->required('username');
            Assert::true($v->fails(), 'should fail when missing');
        },
    ],
    [
        'name' => 'required passes when present',
        'test' => function () {
            $v = Validator::make(['username' => 'bob'])->required('username');
            Assert::true(!$v->fails(), 'should pass when present');
        },
    ],
    [
        'name' => 'email rejects bad address',
        'test' => function () {
            Assert::true(Validator::make(['email' => 'nope'])->email('email')->fails(), 'invalid email');
            Assert::true(!Validator::make(['email' => 'a@b.co'])->email('email')->fails(), 'valid email');
        },
    ],
    [
        'name' => 'string enforces min/max length',
        'test' => function () {
            Assert::true(Validator::make(['n' => 'ab'])->string('n', 3, 10)->fails(), 'too short');
            Assert::true(Validator::make(['n' => 'abcdefghijk'])->string('n', 3, 10)->fails(), 'too long');
            Assert::true(!Validator::make(['n' => 'abcd'])->string('n', 3, 10)->fails(), 'just right');
        },
    ],
    [
        'name' => 'pattern enforces character whitelist',
        'test' => function () {
            $bad = Validator::make(['n' => 'bad name!'])
                ->pattern('n', '/^[A-Za-z0-9_]+$/', 'invalid');
            Assert::true($bad->fails(), 'spaces/punct rejected');
        },
    ],
    [
        'name' => 'in restricts to allowed values',
        'test' => function () {
            Assert::true(Validator::make(['c' => 'ninja'])->in('c', ['warrior', 'mage'])->fails(), 'not allowed');
            Assert::true(!Validator::make(['c' => 'mage'])->in('c', ['warrior', 'mage'])->fails(), 'allowed');
        },
    ],
    [
        'name' => 'int enforces numeric bounds',
        'test' => function () {
            Assert::true(Validator::make(['x' => 5])->int('x', 10, 20)->fails(), 'below min');
            Assert::true(!Validator::make(['x' => 15])->int('x', 10, 20)->fails(), 'in range');
        },
    ],
];
