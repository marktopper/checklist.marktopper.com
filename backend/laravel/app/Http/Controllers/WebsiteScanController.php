<?php

namespace App\Http\Controllers;

use App\Jobs\RunWebsiteScan;
use App\Models\WebsiteScan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class WebsiteScanController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'url' => ['required', 'string', 'max:2048', 'url:https', 'regex:~\Ahttps://[a-z0-9.-]+(?::443)?(?:/[a-zA-Z0-9._/-]*)?\z~'],
            'public_read' => ['required', 'accepted'],
        ], [
            'public_read.required' => 'Reload Checklist and review the public request list before starting a scan.',
        ]);
        $parts = parse_url($validated['url']);
        $host = $parts['host'];
        $path = $parts['path'] ?? '/';
        if (! str_contains($host, '.') || str_ends_with($host, '.')
            || ! filter_var($host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)
            || preg_match('~(?:^|/)\.{1,2}(?:/|$)|//~', $path)
            || in_array($path, ['/robots.txt', '/.well-known/security.txt', '/hacker.txt'], true)) {
            return response()->json(['message' => 'Use the exact public HTTPS page URL.'], 422);
        }

        $token = Str::random(64);
        $scan = WebsiteScan::query()->create([
            'id' => (string) Str::uuid(),
            'url' => 'https://'.$host.$path,
            'access_token_hash' => hash('sha256', $token),
            'status' => 'queued',
            'results' => ['stage' => 'queued', 'public_read_contract' => 2],
            'expires_at' => now()->addHour(),
        ]);
        RunWebsiteScan::dispatch($scan->id)->afterCommit();

        return response()->json([
            'id' => $scan->id,
            'token' => $token,
            'status' => $scan->status,
        ], 202, ['Cache-Control' => 'private, no-store']);
    }

    private function authorizeScan(Request $request, WebsiteScan $scan): void
    {
        $providedToken = $request->bearerToken();
        abort_unless(
            $providedToken !== null && hash_equals($scan->access_token_hash, hash('sha256', $providedToken)),
            404,
        );
        abort_if($scan->expires_at->isPast(), 410, 'This scan result has expired.');
    }

    public function cancel(Request $request, WebsiteScan $scan): JsonResponse
    {
        $this->authorizeScan($request, $scan);
        WebsiteScan::query()->whereKey($scan->id)->whereIn('status', ['queued', 'running'])
            ->update(['status' => 'cancelled']);

        return $this->show($request, $scan->refresh());
    }

    public function show(Request $request, WebsiteScan $scan): JsonResponse
    {
        $this->authorizeScan($request, $scan);
        $results = $scan->results;
        $status = $scan->status;
        if ($request->header('X-Checklist-Report') !== '2') {
            if (isset($results['checks'])) {
                $results['checks'] = array_map(function (array $c): array {
                    if (! in_array($c['status'], ['pass', 'fail', 'warning', 'manual'], true)) {
                        $c['status'] = 'manual';
                    }

                    return $c;
                }, array_slice($results['checks'], 0, 30));
            }
            if ($status === 'cancelled' && ! $request->isMethod('DELETE')) {
                $status = 'failed';
            }
        }

        return response()->json([
            'id' => $scan->id,
            'status' => $status,
            'results' => $results,
            'error' => $scan->status === 'failed' ? $scan->error_message : null,
            'expires_at' => $scan->expires_at->toIso8601String(),
        ], 200, ['Cache-Control' => 'private, no-store']);
    }
}
