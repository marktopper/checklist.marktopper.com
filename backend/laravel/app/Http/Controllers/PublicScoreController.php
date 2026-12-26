<?php

namespace App\Http\Controllers;

use App\Models\WebsiteScan;
use App\ScoreRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;

class PublicScoreController extends Controller
{
    private const HEADERS = [
        'Cache-Control' => 'no-store',
        'X-Robots-Tag' => 'noindex, nofollow',
        'X-Content-Type-Options' => 'nosniff',
    ];

    private function path(string $id): string
    {
        return ScoreRecord::path($id);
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

    private function cancelRefresh(array $record): void
    {
        if (isset($record['running'])) {
            WebsiteScan::query()->whereKey($record['running'])->whereIn('status', ['queued', 'running'])
                ->update(['status' => 'cancelled']);
        }
    }

    public function publish(Request $request, WebsiteScan $scan): JsonResponse
    {
        abort_unless(hash_equals($scan->access_token_hash, hash('sha256', (string) $request->bearerToken())), 404);
        abort_if($scan->expires_at->isPast(), 410);
        $r = $scan->results;
        abort_unless($request->input('publish') === true && $request->input('url') === $scan->url
            && ($r['checked_at_unix'] ?? null) === $request->input('time'), 422);
        $id = $this->identifier($scan->url, (string) $request->header('X-Publication-Key'));
        $record = ScoreRecord::measure($scan, $id, $request->input('findings') === true);
        abort_unless($record, 422);
        Cache::lock('publish:'.$id, 10)->block(3, function () use ($id, $scan, $record) {
            abort_if(Cache::has('revoked:'.$id), 409);
            $path = $this->path($id);
            File::ensureDirectoryExists(dirname($path), 0700);
            abort_if(is_file($path) && $this->record($id)['time'] > $record['time'], 409);
            $slot = 'publication:'.$scan->id;
            Cache::add($slot, $id, $scan->expires_at);
            abort_unless(Cache::get($slot) === $id, 409);
            $previous = is_file($path) ? $this->record($id) : [];
            $this->cancelRefresh($previous);
            $active = isset($previous['running']) && ($previous['started'] ?? 0) + 60 >= now()->timestamp;
            if ($record['authorized'] && (isset($previous['next']) || $active)) {
                $record['next'] = now()->timestamp + 86400;
            }
            ScoreRecord::save($id, $record);
        });

        return response()->json(['id' => $id], 200, self::HEADERS);
    }

    public function schedule(Request $request, string $id): JsonResponse
    {
        $daily = $request->input('daily');
        abort_unless(is_bool($daily), 422);

        return Cache::lock('publish:'.$id, 10)->block(3, function () use ($request, $id, $daily) {
            $record = $this->record($id);
            abort_unless(hash_equals($id, $this->identifier($record['url'], (string) $request->bearerToken())), 403);
            if ($daily) {
                abort_unless($request->input('url') === $record['url'] && $request->input('publish') === true
                    && ! empty($record['authorized']) && $record['time'] > now()->timestamp - 3600, 422);
                $record['next'] ??= now()->timestamp + 86400;
            } else {
                unset($record['next']);
            }
            $this->cancelRefresh($record);
            unset($record['running'], $record['started']);
            ScoreRecord::save($id, $record);

            return response()->json(['daily' => $daily, 'next' => $record['next'] ?? null], 200, self::HEADERS);
        });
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
                $this->cancelRefresh($this->record($id));
                abort_unless(File::delete($this->path($id)), 500);
            }
        });

        return response()->json(['removed' => true], 200, self::HEADERS);
    }

    private function summary(string $id): array
    {
        $r = $this->record($id);

        $applicable = $r['total'] + $r['excluded'] - ($r['na'] ?? 0) - ($r['info'] ?? 0);

        return $r + ['applicable' => $applicable, 'coverage' => (int) round(100 * $r['total'] / $applicable), 'percent' => intdiv(100 * $r['passed'], $r['total']),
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
