<?php

namespace App\Http\Controllers;

use App\Jobs\RunBrowserScan;
use App\Models\WebsiteScan;
use App\ScoreRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class BrowserScanController extends Controller
{
    public function store(Request $request, WebsiteScan $scan): JsonResponse
    {
        abort_unless(RunBrowserScan::available(), 503);
        abort_unless(hash_equals($scan->access_token_hash, hash('sha256', (string) $request->bearerToken())), 404);
        abort_if($scan->expires_at->isPast() || ! ScoreRecord::measure($scan, ''), 410);
        $key = (string) $request->header('X-Browser-Key');
        abort_unless(preg_match('/^[a-f0-9]{64}$/D', $key) && $request->input('url') === $scan->url && $request->input('consent') === true, 422);
        $profile = $request->input('profile');
        abort_unless(in_array($profile, ['mobile', 'tablet', 'desktop'], true), 422);
        $token = Str::random(64);
        $job = WebsiteScan::create([
            'id' => (string) Str::uuid(), 'url' => $scan->url, 'access_token_hash' => hash('sha256', $token),
            'status' => 'queued', 'results' => ['stage' => 'queued', 'kind' => 'browser', 'profile' => $profile],
            'expires_at' => now()->addHour(),
        ]);
        RunBrowserScan::dispatch($job->id, hash('sha256', $key."\n".$scan->url))->onQueue('browser')->afterCommit();

        return response()->json(['id' => $job->id, 'token' => $token], 202, ['Cache-Control' => 'no-store']);
    }

    // Only the service sending the snapshot knows this 30-second single-use ticket.
    public function claim(Request $request): JsonResponse
    {
        $ticket = (string) $request->bearerToken();
        abort_unless(RunBrowserScan::available() && preg_match('/^[a-f0-9]{64}$/D', $ticket), 404);
        $key = 'render:'.hash('sha256', $ticket);
        $entry = Cache::lock($key.':lock', 5)->get(fn () => Cache::pull($key));
        abort_unless(is_array($entry) && $entry['digest'] === $request->input('digest') &&
            WebsiteScan::whereKey($entry['id'])->where('status', 'running')->where('expires_at', '>', now())->exists(), 404);

        return response()->json(['approved' => true], 200, ['Cache-Control' => 'no-store']);
    }
}
