<?php
namespace Aethermoor\Tests;

/** Minimal assertion helpers — throw on failure, used by the zero-dep runner. */
final class Assert
{
    public static function true($cond, string $msg = ''): void
    {
        if ($cond !== true) {
            throw new \RuntimeException('assertTrue failed: ' . $msg);
        }
    }

    public static function equals($expected, $actual, string $msg = ''): void
    {
        if ($expected !== $actual) {
            throw new \RuntimeException(sprintf(
                'assertEquals failed: %s (expected %s, got %s)',
                $msg, var_export($expected, true), var_export($actual, true)
            ));
        }
    }

    public static function greater($a, $b, string $msg = ''): void
    {
        if (!($a > $b)) {
            throw new \RuntimeException("assertGreater failed: $msg ($a !> $b)");
        }
    }

    public static function less($a, $b, string $msg = ''): void
    {
        if (!($a < $b)) {
            throw new \RuntimeException("assertLess failed: $msg ($a !< $b)");
        }
    }
}
