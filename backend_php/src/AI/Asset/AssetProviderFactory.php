<?php
namespace Aethermoor\AI\Asset;

use Aethermoor\AI\Asset\Providers\NullAssetProvider;
use Aethermoor\AI\Asset\Providers\OpenAIAssetProvider;
use Aethermoor\AI\Asset\Providers\GoogleAssetProvider;
use Aethermoor\AI\Asset\Providers\LocalAssetProvider;
use Aethermoor\Core\Bootstrap;

/** Creates and registers all known asset providers. */
final class AssetProviderFactory
{
    public static function registerAll(): void
    {
        $cfg = Bootstrap::$config['ai'] ?? [];

        AssetProviderRegistry::register(new NullAssetProvider());
        AssetProviderRegistry::register(new OpenAIAssetProvider(
            $cfg['openai_key'] ?? (string)getenv('OPENAI_API_KEY')
        ));
        AssetProviderRegistry::register(new GoogleAssetProvider(
            $cfg['google_key'] ?? (string)getenv('GOOGLE_API_KEY')
        ));
        AssetProviderRegistry::register(new LocalAssetProvider(
            $cfg['local_base_url'] ?? (string)(getenv('LOCAL_AI_URL') ?: 'http://localhost:7860/sdapi/v1')
        ));
    }

    public static function make(string $providerKey): ?AssetProviderInterface
    {
        $cfg = Bootstrap::$config['ai'] ?? [];
        return match ($providerKey) {
            'null'   => new NullAssetProvider(),
            'openai' => new OpenAIAssetProvider($cfg['openai_key'] ?? (string)getenv('OPENAI_API_KEY')),
            'google' => new GoogleAssetProvider($cfg['google_key'] ?? (string)getenv('GOOGLE_API_KEY')),
            'local'  => new LocalAssetProvider($cfg['local_base_url'] ?? 'http://localhost:7860/sdapi/v1'),
            default  => null,
        };
    }
}
