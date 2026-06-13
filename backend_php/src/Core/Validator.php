<?php
namespace Aethermoor\Core;

/**
 * Lightweight input validator. Collects errors; throws ValidationException via
 * Response on failure when ->validate() is called. Keeps controllers clean.
 */
final class Validator
{
    private array $data;
    private array $errors = [];

    public function __construct(array $data)
    {
        $this->data = $data;
    }

    public static function make(array $data): self
    {
        return new self($data);
    }

    public function required(string $field): self
    {
        $v = $this->data[$field] ?? null;
        if ($v === null || $v === '') {
            $this->errors[$field][] = 'is required';
        }
        return $this;
    }

    public function string(string $field, int $min = 0, int $max = 255): self
    {
        $v = $this->data[$field] ?? null;
        if ($v !== null) {
            if (!is_string($v)) {
                $this->errors[$field][] = 'must be a string';
            } else {
                $len = mb_strlen($v);
                if ($len < $min) $this->errors[$field][] = "must be at least $min chars";
                if ($len > $max) $this->errors[$field][] = "must be at most $max chars";
            }
        }
        return $this;
    }

    public function email(string $field): self
    {
        $v = $this->data[$field] ?? null;
        if ($v !== null && !filter_var($v, FILTER_VALIDATE_EMAIL)) {
            $this->errors[$field][] = 'must be a valid email';
        }
        return $this;
    }

    public function pattern(string $field, string $regex, string $msg): self
    {
        $v = $this->data[$field] ?? null;
        if ($v !== null && !preg_match($regex, (string)$v)) {
            $this->errors[$field][] = $msg;
        }
        return $this;
    }

    public function int(string $field, ?int $min = null, ?int $max = null): self
    {
        $v = $this->data[$field] ?? null;
        if ($v !== null) {
            if (!is_numeric($v)) {
                $this->errors[$field][] = 'must be a number';
            } else {
                $n = (int)$v;
                if ($min !== null && $n < $min) $this->errors[$field][] = "must be >= $min";
                if ($max !== null && $n > $max) $this->errors[$field][] = "must be <= $max";
            }
        }
        return $this;
    }

    public function in(string $field, array $allowed): self
    {
        $v = $this->data[$field] ?? null;
        if ($v !== null && !in_array($v, $allowed, true)) {
            $this->errors[$field][] = 'is not an allowed value';
        }
        return $this;
    }

    public function fails(): bool
    {
        return !empty($this->errors);
    }

    public function errors(): array
    {
        return $this->errors;
    }

    /** Send a 422 and halt if validation failed. */
    public function validate(): void
    {
        if ($this->fails()) {
            Response::error('validation_failed', 'Invalid input', 422, ['fields' => $this->errors]);
        }
    }
}
