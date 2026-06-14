<?php
namespace Aethermoor\AI;

use Aethermoor\AI\Providers\OpenAIProvider;
use Aethermoor\AI\Providers\AnthropicProvider;
use Aethermoor\AI\Providers\GoogleProvider;
use Aethermoor\AI\Providers\LocalModelProvider;
use Aethermoor\AI\Providers\NullProvider;
use Aethermoor\Core\Bootstrap;

/**
 * Instantiates and registers all known providers.
 * API keys are read from config (config.php / env vars).
 * A provider with no API key is registered but will fail gracefully on generate().
 */
final class ProviderFactory
{
    public static function registerAll(): void
    {
        $cfg = Bootstrap::$config['ai'] ?? [];

        ProviderRegistry::register(new OpenAIProvider(
            $cfg['openai_key'] ?? (string)getenv('OPENAI_API_KEY')
        ));
        ProviderRegistry::register(new AnthropicProvider(
            $cfg['anthropic_key'] ?? (string)getenv('ANTHROPIC_API_KEY')
        ));
        ProviderRegistry::register(new GoogleProvider(
            $cfg['google_key'] ?? (string)getenv('GOOGLE_API_KEY')
        ));
        ProviderRegistry::register(new LocalModelProvider(
            $cfg['local_base_url'] ?? (string)(getenv('LOCAL_AI_URL') ?: 'http://localhost:11434/v1')
        ));
        ProviderRegistry::register(new NullProvider());
    }

    /** Instantiate a single provider by key (used in tests / health checks). */
    public static function make(string $providerKey): ?AIProviderInterface
    {
        $cfg = Bootstrap::$config['ai'] ?? [];
        return match ($providerKey) {
            'openai'    => new OpenAIProvider($cfg['openai_key']    ?? (string)getenv('OPENAI_API_KEY')),
            'anthropic' => new AnthropicProvider($cfg['anthropic_key'] ?? (string)getenv('ANTHROPIC_API_KEY')),
            'google'    => new GoogleProvider($cfg['google_key']    ?? (string)getenv('GOOGLE_API_KEY')),
            'local'     => new LocalModelProvider($cfg['local_base_url'] ?? 'http://localhost:11434/v1'),
            'null'      => new NullProvider(),
            default     => null,
        };
    }
}
