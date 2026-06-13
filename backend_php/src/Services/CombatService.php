<?php
namespace Aethermoor\Services;

/**
 * Server-authoritative, data-driven combat resolution. Pure functions with an
 * injectable RNG seed so outcomes are deterministic and unit-testable (parity
 * vectors). Formulas documented in docs/combat_foundation.md. No hardcoded
 * skills — skill/weapon coefficients come from item/skill data passed in.
 */
final class CombatService
{
    /**
     * Resolve a single attack.
     *
     * @param array $attacker  ['damage'=>int,'strength'=>int,'dexterity'=>int,'crit_bonus'=>float]
     * @param array $defender  ['armor'=>int,'resistances'=>['fire'=>int,...],'hp'=>int]
     * @param array $opts      ['element'=>?string,'skill_coeff'=>float,'seed'=>?int]
     * @return array           ['damage'=>int,'crit'=>bool,'mitigated'=>int,'defender_hp'=>int,'killed'=>bool]
     */
    public static function resolveAttack(array $attacker, array $defender, array $opts = []): array
    {
        $seed = $opts['seed'] ?? null;
        $rng = self::rng($seed);

        $baseDamage = (int)($attacker['damage'] ?? 1);
        $strength   = (int)($attacker['strength'] ?? 0);
        $dexterity  = (int)($attacker['dexterity'] ?? 0);
        $skillCoeff = (float)($opts['skill_coeff'] ?? 1.0);

        // Raw damage = (weapon + strength scaling) * skill coefficient, +/-10% variance.
        $raw = ($baseDamage + $strength * 0.5) * $skillCoeff;
        $variance = 0.9 + ($rng() * 0.2);           // 0.90 .. 1.10
        $raw *= $variance;

        // Critical hit: 5% base + dexterity scaling + attacker bonus, x1.5 damage.
        // Deterministic at the extremes: >=1.0 always crits, <=0 never crits;
        // otherwise rolled (capped at 95% so normal builds are never guaranteed).
        $critChance = max(0.0, 0.05 + ($dexterity * 0.002) + (float)($attacker['crit_bonus'] ?? 0));
        if ($critChance >= 1.0) {
            $crit = true;
        } elseif ($critChance <= 0.0) {
            $crit = false;
        } else {
            $crit = $rng() < min(0.95, $critChance);
        }
        if ($crit) {
            $raw *= 1.5;
        }

        // Physical mitigation via armor: reduction = armor / (armor + 50 + 10*level_proxy).
        $armor = max(0, (int)($defender['armor'] ?? 0));
        $physReduction = $armor / ($armor + 100);    // diminishing returns, 0..<1
        $afterArmor = $raw * (1 - $physReduction);

        // Elemental resistance if an element is specified (percentage 0..75 cap).
        $element = $opts['element'] ?? null;
        if ($element) {
            $res = (int)(($defender['resistances'][$element] ?? 0));
            $res = max(-100, min(75, $res));
            $afterArmor *= (1 - $res / 100);
        }

        $final = max(1, (int)round($afterArmor));
        $hp = (int)($defender['hp'] ?? 0);
        $newHp = max(0, $hp - $final);

        return [
            'damage'      => $final,
            'crit'        => $crit,
            'mitigated'   => max(0, (int)round($raw - $afterArmor)),
            'defender_hp' => $newHp,
            'killed'      => $newHp <= 0,
        ];
    }

    /** XP and gold awarded for a kill (data-driven from the monster template). */
    public static function killReward(array $monster, ?int $seed = null): array
    {
        $rng = self::rng($seed);
        $goldMin = (int)($monster['gold_min'] ?? 0);
        $goldMax = (int)($monster['gold_max'] ?? $goldMin);
        $gold = $goldMin + (int)floor($rng() * max(1, $goldMax - $goldMin + 1));
        return [
            'xp'   => (int)($monster['xp_reward'] ?? 0),
            'gold' => $gold,
        ];
    }

    /** Deterministic-if-seeded RNG returning floats in [0,1). */
    private static function rng(?int $seed): callable
    {
        if ($seed === null) {
            return static fn(): float => mt_rand() / mt_getrandmax();
        }
        $state = $seed & 0x7fffffff;
        return static function () use (&$state): float {
            // Park-Miller minimal standard LCG — stable across PHP versions.
            $state = ($state * 48271) % 0x7fffffff;
            return $state / 0x7fffffff;
        };
    }
}
