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
            'url' => ['required', 'string', 'max:2048', 'url:http,https'],
        ]);
        $urlParts = parse_url($validated['url']);
        if (is_array($urlParts) && (isset($urlParts['user']) || isset($urlParts['pass']))) {
            return response()->json([
                'message' => 'Remove embedded username and password information from the website URL.',
                'errors' => ['url' => ['Embedded credentials are not allowed.']],
            ], 422);
        }
        $url = preg_replace('/#.*$/s', '', $validated['url']) ?? $validated['url'];

        $token = Str::random(64);
        $scan = WebsiteScan::query()->create([
            'id' => (string) Str::uuid(),
            'url' => $url,
            'access_token_hash' => hash('sha256', $token),
            'status' => 'queued',
            'expires_at' => now()->addDay(),
        ]);

        RunWebsiteScan::dispatch($scan->id)->afterCommit();

        return response()->json([
            'id' => $scan->id,
            'token' => $token,
            'status' => $scan->status,
        ], 202);
    }

    public function show(Request $request, WebsiteScan $scan): JsonResponse
    {
        $providedToken = $request->bearerToken();
        abort_unless(
            $providedToken !== null && hash_equals($scan->access_token_hash, hash('sha256', $providedToken)),
            404,
        );
        abort_if($scan->expires_at->isPast(), 410, 'This scan result has expired.');

        return response()->json([
            'id' => $scan->id,
            'status' => $scan->status,
            'results' => $scan->results,
            'error' => $scan->status === 'failed' ? $scan->error_message : null,
            'expires_at' => $scan->expires_at->toIso8601String(),
        ]);
    }
}
