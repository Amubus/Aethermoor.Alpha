<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\AI\ProviderRegistry;
use Aethermoor\AI\ProviderHealthService;
use Aethermoor\AI\ProviderUsageTracking;
use Aethermoor\AI\ProviderFactory;

/**
 * Provider management endpoints (superadmin).
 *
 * Routes:
 *   GET  /api/admin/ai/providers                     — list all providers
 *   GET  /api/admin/ai/providers/{key}/health        — run health check
 *   POST /api/admin/ai/providers/health              — check all
 *   PUT  /api/admin/ai/providers/{key}/enabled       — enable/disable
 *   GET  /api/admin/ai/providers/usage               — usage stats
 */
final class AIProviderController
{
    public function index(Request $req, ?array $auth = null): void
    {
        Response::ok(['providers' => ProviderRegistry::all()]);
    }

    public function healthCheck(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = ProviderHealthService::check($key);
        Response::ok(['provider_key' => $key, 'health' => $result]);
    }

    public function healthCheckAll(Request $req, ?array $auth = null): void
    {
        $results = ProviderHealthService::checkAll();
        Response::ok(['results' => $results]);
    }

    public function setEnabled(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $enabled = (bool)($req->body['enabled'] ?? false);

        $known = array_column(ProviderRegistry::all(), 'provider_key');
        if (!in_array($key, $known, true)) {
            Response::error('not_found', "Provider '$key' not found", 404);
            return;
        }
        ProviderRegistry::setEnabled($key, $enabled);
        Response::ok(['provider_key' => $key, 'is_enabled' => $enabled]);
    }

    public function usage(Request $req, ?array $auth = null): void
    {
        $providerKey = $req->query['provider_key']  ?? null;
        $contentType = $req->query['content_type']  ?? null;
        $daysBack    = (int)($req->query['days']    ?? 30);

        $summary = ProviderUsageTracking::summary($providerKey, $contentType, $daysBack);
        $totals  = ProviderUsageTracking::totals($daysBack);

        Response::ok([
            'period_days'  => $daysBack,
            'totals'       => $totals,
            'daily_detail' => $summary,
        ]);
    }
}
