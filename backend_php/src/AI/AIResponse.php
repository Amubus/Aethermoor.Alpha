<?php
namespace Aethermoor\AI;

/** Immutable value object returned by every provider. */
final class AIResponse
{
    public readonly bool    $success;
    public readonly string  $providerKey;
    public readonly string  $model;
    public readonly ?string $text;
    public readonly ?string $imageUrl;
    public readonly ?string $imageBase64;
    public readonly int     $tokensIn;
    public readonly int     $tokensOut;
    public readonly float   $costEstimate;
    public readonly int     $generationMs;
    public readonly ?string $errorMessage;
    public readonly array   $rawResponse;

    public function __construct(
        bool    $success,
        string  $providerKey,
        string  $model,
        ?string $text         = null,
        ?string $imageUrl     = null,
        ?string $imageBase64  = null,
        int     $tokensIn     = 0,
        int     $tokensOut    = 0,
        float   $costEstimate = 0.0,
        int     $generationMs = 0,
        ?string $errorMessage = null,
        array   $rawResponse  = []
    ) {
        $this->success       = $success;
        $this->providerKey   = $providerKey;
        $this->model         = $model;
        $this->text          = $text;
        $this->imageUrl      = $imageUrl;
        $this->imageBase64   = $imageBase64;
        $this->tokensIn      = $tokensIn;
        $this->tokensOut     = $tokensOut;
        $this->costEstimate  = $costEstimate;
        $this->generationMs  = $generationMs;
        $this->errorMessage  = $errorMessage;
        $this->rawResponse   = $rawResponse;
    }

    public static function failure(
        string $providerKey,
        string $model,
        string $error,
        int    $ms = 0,
        array  $rawResponse = []
    ): self {
        return new self(false, $providerKey, $model,
            null, null, null, 0, 0, 0.0, $ms, $error, $rawResponse);
    }

    public function toArray(): array
    {
        return [
            'success'        => $this->success,
            'provider_key'   => $this->providerKey,
            'model'          => $this->model,
            'tokens_in'      => $this->tokensIn,
            'tokens_out'     => $this->tokensOut,
            'cost_estimate'  => $this->costEstimate,
            'generation_ms'  => $this->generationMs,
            'error_message'  => $this->errorMessage,
        ];
    }
}
