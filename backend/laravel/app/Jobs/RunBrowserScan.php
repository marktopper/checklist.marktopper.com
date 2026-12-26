<?php

namespace App\Jobs;

use App\Models\WebsiteScan;
use GuzzleHttp\Psr7\Utils;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Throwable;

class RunBrowserScan implements ShouldQueue
{
    use Dispatchable, Queueable;

    public int $tries = 1;

    public int $timeout = 58;

    public bool $failOnTimeout = true;

    public function __construct(public readonly string $id, public readonly string $proof) {}

    public static function available(): bool
    {
        return (bool) preg_match('~^https://checklist-render\.[a-z0-9-]+\.workers\.dev$~D', (string) config('services.render.url'));
    }

    // One instance, one worker. Keep the UTC budget across EasyPanel redeploys.
    private function budgetAvailable(bool $reserve): bool
    {
        return Cache::lock('browser-budget', 5)->block(2, function () use ($reserve) {
            $dir = storage_path('app/public-scores');
            File::ensureDirectoryExists($dir, 0700);
            $path = $dir.'/.render-budget.json';
            $date = now('UTC')->toDateString();
            $budget = is_file($path) ? json_decode(File::get($path), true, flags: JSON_THROW_ON_ERROR) : [];
            $used = ($budget['date'] ?? null) === $date ? $budget['used'] : 0;
            if ($used >= 6) {
                return false;
            }
            if (! $reserve) {
                return true;
            }
            $next = ['date' => $date, 'used' => $used + 1];
            File::replace($path, json_encode($next, JSON_THROW_ON_ERROR), 0600);

            return File::json($path) === $next;
        });
    }

    private function write(array $data, string $status = 'running', ?string $error = null): bool
    {
        return (bool) WebsiteScan::whereKey($this->id)->where('status', 'running')->where('expires_at', '>', now())->update([
            'status' => $status, 'results' => json_encode(['kind' => 'browser'] + $data, JSON_THROW_ON_ERROR), 'error_message' => $error,
        ]);
    }

    public function handle(): void
    {
        $job = WebsiteScan::find($this->id);
        if (! $job || ($job->results['kind'] ?? null) !== 'browser' || $job->status !== 'queued') {
            return;
        }
        if (! self::available() || $job->created_at->lt(now()->subMinutes(3)) || $job->expires_at->isPast()) {
            $this->failed(null);

            return;
        }
        if (! WebsiteScan::whereKey($this->id)->where('status', 'queued')->update(['status' => 'running'])) {
            return;
        }
        $profile = $job->results['profile'];
        $cacheKey = null;
        try {
            if (! $this->write(['stage' => 'verifying'])) {
                return;
            }
            if (! $this->budgetAvailable(false)) {
                $this->write(['stage' => 'stopped'], 'failed', 'The daily hosted browser allowance is used. Try tomorrow UTC or use local evidence.');

                return;
            }
            $source = Http::withoutRedirecting()->withOptions(['sink' => fopen('php://memory', 'w+')])->timeout(24)->withToken(config('services.website_auditor.token'))
                ->post(rtrim(config('services.website_auditor.url'), '/').'/v2/snapshot', ['url' => $job->url, 'proof' => $this->proof]);
            if (! $source->ok()) {
                $this->write(['stage' => 'stopped'], 'failed', $source->status() === 403 ?
                    'Check the exact owner header, robots rules and same-origin assets. No browser launched.' :
                    'The snapshot could not be completed. Check the asset limits or use local evidence.');

                return;
            }
            if (! $this->write(['stage' => 'rendering', 'profile' => $profile])) {
                return;
            }
            if (Http::withoutRedirecting()->timeout(3)->get(config('services.render.url').'/ready')->status() !== 204) {
                $this->write(['stage' => 'stopped'], 'failed', 'Free browser capacity unavailable. Try later or use local evidence.');

                return;
            }
            if (! $this->budgetAvailable(true)) {
                $this->write(['stage' => 'stopped'], 'failed', 'The daily hosted browser allowance is used. Try tomorrow UTC or use local evidence.');

                return;
            }
            $body = json_encode(['profile' => $profile, 'files' => $source->json()], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
            $ticket = bin2hex(random_bytes(32));
            $cacheKey = 'render:'.hash('sha256', $ticket);
            Cache::put($cacheKey, ['id' => $this->id, 'digest' => hash('sha256', $body)], 30);
            $stream = Utils::streamFor(fopen('php://memory', 'w+'));
            $stream->write($body);
            $stream->rewind();
            $result = Http::withoutRedirecting()->timeout(28)->withToken($ticket)->withBody($stream, 'application/json')->post(config('services.render.url').'/run');
            $rows = $result->json('rows');
            if (! $result->ok() || Cache::has($cacheKey) || ! is_array($rows) || ! array_is_list($rows) || count($rows) !== 12) {
                $this->failed(null);

                return;
            }
            $safe = [];
            $ids = [23, 44, 50, 51, 52, 53, 54, 55, 59, 60, 61, 73];
            foreach ($rows as $row) {
                $id = $row['id'] ?? null;
                if (! in_array($id, $ids, true) || isset($safe[$id])) {
                    $this->failed(null);

                    return;
                }
                foreach (['samples', 'issues', 'unknown'] as $field) {
                    if (! is_int($row[$field] ?? null) || $row[$field] < 0 || $row[$field] > 100000) {
                        $this->failed(null);

                        return;
                    }
                }
                if ($row['samples'] < $row['issues'] + $row['unknown']) {
                    $this->failed(null);

                    return;
                }
                $safe[$id] = ['id' => $id, 'profile' => $profile, 'source' => $id >= 50 && $id <= 55 ? 'axe' : 'browser',
                    'samples' => $row['samples'], 'issues' => $row['issues'], 'unknown' => $row['unknown'],
                    'absent' => $row['samples'] === 0 && in_array($id, [23, 59, 60, 61, 73], true)];
            }
            $this->write(['stage' => 'done', 'rows' => array_values($safe), 'profile' => $profile, 'time' => now()->getTimestampMs()], 'completed');
        } catch (Throwable) {
            $this->failed(null);
        } finally {
            if ($cacheKey) {
                Cache::forget($cacheKey);
            }
        }
    }

    public function failed(?Throwable $exception): void
    {
        WebsiteScan::whereKey($this->id)->whereIn('status', ['queued', 'running'])->update(['status' => 'failed',
            'error_message' => 'The browser check did not finish. Check that the page works offline with its declared assets or use local evidence.']);
    }
}
