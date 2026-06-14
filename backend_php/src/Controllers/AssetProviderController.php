<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\AI\Asset\AssetProviderRegistry;
use Aethermoor\AI\Asset\AssetProviderHealthMonitor;
use Aethermoor\AI\Asset\AssetProviderUsageTracking;

final class AssetProviderController
{
    public static function listProviders(Request $req, array $auth): void
    {
        $registry  = AssetProviderRegistry::boot();
        $providers = $registry->all();
        Response::ok(['providers' => $providers]);
    }

    public static function healthCheck(Request $req, array $auth, array $params): void
    {
        $key    = $params['key'] ?? '';
        $result = AssetProviderHealthMonitor::check($key);
        Response::ok(['health' => $result]);
    }

    public static function healthCheckAll(Request $req, array $auth): void
    {
        $results = AssetProviderHealthMonitor::checkAll();
        Response::ok(['health' => $results]);
    }

    public static function setEnabled(Request $req, array $auth, array $params): void
    {
        // Requires admin_level >= 3 (enforced in routes)
        $key     = $params['key'] ?? '';
        $body    = $req->body();
        $enabled = !empty($body['enabled']);
        $registry = AssetProviderRegistry::boot();
        $registry->setEnabled($key, $enabled);
        Response::ok(['provider_key' => $key, 'enabled' => $enabled]);
    }

    public static function usageSummary(Request $req, array $auth, array $params): void
    {
        $key  = $params['key'] ?? null;
        $days = (int)($req->query()['days'] ?? 30);
        Response::ok([
            'usage'  => AssetProviderUsageTracking::summary($key ?: null, $days),
            'totals' => AssetProviderUsageTracking::totals($days),
        ]);
    }
}
