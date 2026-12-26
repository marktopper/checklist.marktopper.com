<?php

namespace App\Http\Controllers;

use App\Models\WebsiteScan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use RuntimeException;

class PublicScoreController extends Controller
{
    private const HEADERS = [
        'Cache-Control' => 'no-store',
        'X-Robots-Tag' => 'noindex, nofollow',
        'X-Content-Type-Options' => 'nosniff',
    ];

    private function path(string $id): string
    {
        return storage_path('app/public-scores/'.$id.'.json');
    }

    private function record(string $id): array
    {
        $path = $this->path($id);
        abort_unless(is_file($path), 404);

        return File::json($path);
    }

    private function identifier(string $url, string $key): string
    {
        abort_unless(preg_match('/^[a-f0-9]{64}$/D', $key), 403);

        return hash('sha256', $key."\n".$url);
    }

    public function publish(Request $request, WebsiteScan $scan): JsonResponse
    {
        abort_unless(hash_equals($scan->access_token_hash, hash('sha256', (string) $request->bearerToken())), 404);
        abort_if($scan->expires_at->isPast(), 410);
        $r = $scan->results;
        abort_unless($request->input('publish') === true && $scan->status === 'completed'
            && ($r['version'] ?? null) === 2 && empty($r['partial'])
            && ($r['requests'] ?? null) === ['robots', 'page']
            && ($r['requested_url'] ?? null) === $scan->url && ($r['final_url'] ?? null) === $scan->url
            && $request->input('url') === $scan->url
            && is_int($r['checked_at_unix'] ?? null) && $r['checked_at_unix'] === $request->input('time')
            && $r['checked_at_unix'] <= time() + 60 && $r['checked_at_unix'] > time() - 3600, 422);
        $id = $this->identifier($scan->url, (string) $request->header('X-Publication-Key'));
        $passed = $issues = 0;
        foreach ($r['checks'] as $check) {
            abort_if($check['key'] === 'source' && $check['status'] === 'unavailable', 422);
            if ($check['status'] === 'pass') {
                $passed++;
            } elseif (in_array($check['status'], ['warning', 'fail', 'needs_attention'], true)) {
                $issues++;
            }
        }
        $total = $passed + $issues;
        abort_unless($total > 0, 422);
        $record = ['url' => $scan->url, 'time' => $r['checked_at_unix'], 'passed' => $passed,
            'total' => $total, 'excluded' => count($r['checks']) - $total];
        Cache::lock('publish:'.$id, 10)->block(3, function () use ($id, $scan, $record) {
            abort_if(Cache::has('revoked:'.$id), 409);
            $path = $this->path($id);
            File::ensureDirectoryExists(dirname($path), 0700);
            abort_if(is_file($path) && $this->record($id)['time'] > $record['time'], 409);
            $slot = 'publication:'.$scan->id;
            Cache::add($slot, $id, $scan->expires_at);
            abort_unless(Cache::get($slot) === $id, 409);
            File::replace($path, json_encode($record, JSON_THROW_ON_ERROR), 0600);
            if ($this->record($id) !== $record) {
                throw new RuntimeException('Could not save score.');
            }
        });

        return response()->json(['id' => $id], 200, self::HEADERS);
    }

    public function remove(Request $request, string $id): JsonResponse
    {
        Cache::lock('publish:'.$id, 10)->block(3, function () use ($request, $id) {
            $url = $request->input('url');
            abort_unless(is_string($url) && hash_equals($id, $this->identifier($url, (string) $request->bearerToken())), 403);
            // DELETE can arrive before an in-flight publish. Keep the revocation
            // longer than any outstanding scan in the same temporary database.
            abort_unless(Cache::put('revoked:'.$id, true, 7200), 500);
            if (is_file($this->path($id))) {
                abort_unless(File::delete($this->path($id)), 500);
            }
        });

        return response()->json(['removed' => true], 200, self::HEADERS);
    }

    private function summary(string $id): array
    {
        $r = $this->record($id);

        return $r + ['percent' => intdiv(100 * $r['passed'], $r['total']),
            'historical' => $r['time'] < now()->timestamp - 86400,
            'date' => gmdate('Y-m-d H:i:s', $r['time']).' UTC', 'id' => $id];
    }

    public function page(string $id): Response
    {
        return response()->view('score', $this->summary($id), 200, self::HEADERS);
    }

    public function badge(string $id): Response
    {
        $r = $this->summary($id);

        return response()->view('badge', $r, 200, self::HEADERS + ['Content-Type' => 'image/svg+xml']);
    }
}
