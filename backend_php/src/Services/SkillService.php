<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\WorldRepository;

/**
 * Data-driven skill execution engine. All skill behaviour is derived from the
 * skill_templates.data JSON; no skills are hardcoded here.
 *
 * Supported effect types (from tags):
 *   attack / spell     — deal damage to a single target
 *   aoe                — damage all targets passed in $targets
 *   heal               — restore HP to the caster
 *   buff               — apply a stat buff to the caster
 *   debuff             — apply a stat debuff to a target
 *   projectile         — ranged single-target damage (same as attack; range enforced by client)
 *   summon             — minion placeholder (deals damage pulse; full summon = Phase 3 content)
 */
final class SkillService
{
    /**
     * Execute a skill use: validate, deduct mana, apply effect, set cooldown.
     *
     * @param array      $char      Character row from DB (must include all stat columns + mana)
     * @param string     $skillKey  Which skill to use
     * @param array|null $target    Spawn row (for damage/debuff skills) — null for self-targeting skills
     * @param array      $targets   Multiple spawn rows for AoE skills
     * @param int|null   $seed      Deterministic RNG seed (for tests)
     * @return array Result containing effect details
     */
    public static function use(array $char, string $skillKey, ?array $target = null,
                                array $targets = [], ?int $seed = null): array
    {
        $characterId = (int)$char['id'];

        // Resolve skill template
        $skillRow = SkillRepository::characterSkill($characterId, $skillKey);
        if (!$skillRow) {
            return self::err('skill_not_known', "You do not know skill: $skillKey");
        }
        $data = self::decode($skillRow['data']);
        $skillLevel = (int)$skillRow['level'];

        // Check cooldown
        $readyAt = SkillRepository::cooldownReadyAt($characterId, $skillKey);
        if ($readyAt) {
            return self::err('on_cooldown', 'Skill is on cooldown', ['ready_at' => $readyAt]);
        }

        // Check mana cost (scales slightly with skill level, minimum 0)
        $manaCost = max(0, (int)($data['mana_cost'] ?? 0) + ($skillLevel - 1));
        if ((int)$char['mana'] < $manaCost) {
            return self::err('insufficient_mana', 'Not enough mana', ['required' => $manaCost, 'have' => (int)$char['mana']]);
        }

        // Deduct mana
        if ($manaCost > 0) {
            CharacterRepository::save($characterId, ['mana' => max(0, (int)$char['mana'] - $manaCost)]);
        }

        // Determine skill effect type from tags
        $tags = (array)($data['tags'] ?? []);
        $effectType = self::resolveEffectType($tags);

        // Damage effectiveness scales with skill level
        $effectiveness = (float)($data['damage_effectiveness'] ?? 100) / 100.0;
        $effectiveness *= (1.0 + ($skillLevel - 1) * 0.05); // +5% per level

        // Load attacker combat stats
        $equipment = ItemRepository::equipment($characterId);
        $attacker = CharacterService::combatStats($char, $equipment);

        $result = [
            'skill_key'   => $skillKey,
            'skill_name'  => $skillRow['name'],
            'mana_cost'   => $manaCost,
            'mana_left'   => max(0, (int)$char['mana'] - $manaCost),
            'effect_type' => $effectType,
            'effects'     => [],
        ];

        // Resolve element from tags
        $element = null;
        foreach (['fire', 'cold', 'lightning', 'chaos', 'arcane'] as $el) {
            if (in_array($el, $tags, true)) {
                $element = $el;
                break;
            }
        }

        switch ($effectType) {
            case 'attack':
            case 'spell':
            case 'projectile':
                if ($target) {
                    $hit = CombatService::resolveAttack(
                        $attacker,
                        ['armor' => (int)($target['armor'] ?? 0),
                         'hp'    => (int)($target['current_hp'] ?? $target['hp'] ?? 0),
                         'resistances' => self::decode($target['resistances'] ?? null)],
                        ['element' => $element, 'skill_coeff' => $effectiveness, 'seed' => $seed]
                    );
                    if ($hit['killed']) {
                        WorldRepository::killSpawn((int)$target['id'], 60);
                    } else {
                        WorldRepository::damageSpawn((int)$target['id'], $hit['defender_hp']);
                    }
                    $result['effects'][] = [
                        'target_spawn_id' => (int)$target['id'],
                        'damage'          => $hit['damage'],
                        'crit'            => $hit['crit'],
                        'monster_hp'      => $hit['defender_hp'],
                        'killed'          => $hit['killed'],
                    ];
                }
                break;

            case 'aoe':
                foreach ($targets as $t) {
                    $hit = CombatService::resolveAttack(
                        $attacker,
                        ['armor' => (int)($t['armor'] ?? 0),
                         'hp'    => (int)($t['current_hp'] ?? $t['hp'] ?? 0),
                         'resistances' => self::decode($t['resistances'] ?? null)],
                        ['element' => $element, 'skill_coeff' => $effectiveness * 0.7, 'seed' => $seed]
                    );
                    if ($hit['killed']) {
                        WorldRepository::killSpawn((int)$t['id'], 60);
                    } else {
                        WorldRepository::damageSpawn((int)$t['id'], $hit['defender_hp']);
                    }
                    $result['effects'][] = [
                        'target_spawn_id' => (int)$t['id'],
                        'damage'          => $hit['damage'],
                        'crit'            => $hit['crit'],
                        'monster_hp'      => $hit['defender_hp'],
                        'killed'          => $hit['killed'],
                    ];
                    $seed = $seed !== null ? $seed + 1 : null;
                }
                break;

            case 'heal':
                $healAmount = (int)round((int)$char['max_hp'] * 0.20 * $effectiveness);
                $newHp = min((int)$char['max_hp'], (int)$char['hp'] + $healAmount);
                CharacterRepository::save($characterId, ['hp' => $newHp]);
                $result['effects'][] = ['healed' => $healAmount, 'hp' => $newHp];
                break;

            case 'buff':
                $buffStats = self::buffStatsFromData($data, $skillLevel);
                $duration  = (int)($data['buff_duration'] ?? 30);
                SkillRepository::applyBuff($characterId, $skillKey, $skillKey, $duration, $buffStats, false, 1);
                $result['effects'][] = ['buff_applied' => $skillKey, 'duration' => $duration, 'stats' => $buffStats];
                break;

            case 'debuff':
                if ($target) {
                    // Debuffs are tracked on the caster for simplicity in MVP;
                    // the target's stats are modified at combat resolution via the returned debuff list.
                    $debuffStats = self::buffStatsFromData($data, $skillLevel, true);
                    $duration    = (int)($data['buff_duration'] ?? 10);
                    $result['effects'][] = [
                        'debuff_applied'  => $skillKey,
                        'target_spawn_id' => $target['id'],
                        'duration'        => $duration,
                        'stats'           => $debuffStats,
                    ];
                }
                break;

            case 'summon':
                // Summon placeholder: deal a pulse of arcane damage (minion strike proxy).
                if ($target) {
                    $hit = CombatService::resolveAttack(
                        array_merge($attacker, ['damage' => (int)($attacker['damage'] * 0.5)]),
                        ['armor' => (int)($target['armor'] ?? 0),
                         'hp'    => (int)($target['current_hp'] ?? 0),
                         'resistances' => self::decode($target['resistances'] ?? null)],
                        ['element' => 'arcane', 'skill_coeff' => $effectiveness, 'seed' => $seed]
                    );
                    if ($hit['killed']) {
                        WorldRepository::killSpawn((int)$target['id'], 60);
                    } else {
                        WorldRepository::damageSpawn((int)$target['id'], $hit['defender_hp']);
                    }
                    $result['effects'][] = [
                        'summon_pulse'    => true,
                        'target_spawn_id' => (int)$target['id'],
                        'damage'          => $hit['damage'],
                        'monster_hp'      => $hit['defender_hp'],
                        'killed'          => $hit['killed'],
                    ];
                }
                break;
        }

        // Set cooldown
        $cooldown = (int)($data['cooldown'] ?? 0);
        if ($cooldown > 0) {
            SkillRepository::setCooldown($characterId, $skillKey, $cooldown);
        }

        $result['cooldown'] = $cooldown;
        return ['ok' => true, 'result' => $result];
    }

    /** Derive the primary effect type from the skill's tag list. */
    private static function resolveEffectType(array $tags): string
    {
        if (in_array('aoe', $tags, true)) {
            return 'aoe';
        }
        if (in_array('heal', $tags, true)) {
            return 'heal';
        }
        if (in_array('buff', $tags, true)) {
            return 'buff';
        }
        if (in_array('debuff', $tags, true)) {
            return 'debuff';
        }
        if (in_array('summon', $tags, true)) {
            return 'summon';
        }
        if (in_array('projectile', $tags, true)) {
            return 'projectile';
        }
        if (in_array('spell', $tags, true)) {
            return 'spell';
        }
        return 'attack';
    }

    /** Derive stat modifiers from skill data for buff/debuff application. */
    private static function buffStatsFromData(array $data, int $level, bool $negate = false): array
    {
        $effectiveness = (float)($data['damage_effectiveness'] ?? 20) / 100.0;
        $pct = (int)round($effectiveness * 20 + $level * 2);
        $stats = [
            'damage_pct'  => $negate ? -$pct : $pct,
            'speed_pct'   => $negate ? -5 : 10,
        ];
        return $stats;
    }

    private static function decode($json): array
    {
        if (is_array($json)) {
            return $json;
        }
        if (is_string($json) && $json !== '') {
            $d = json_decode($json, true);
            return is_array($d) ? $d : [];
        }
        return [];
    }

    private static function err(string $code, string $message, array $extra = []): array
    {
        return array_merge(['ok' => false, 'error' => $code, 'message' => $message], $extra);
    }
}
