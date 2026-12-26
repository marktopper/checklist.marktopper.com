<?php

namespace App\Jobs;

use App\Models\WebsiteScan;
use App\ScoreRecord;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class RefreshScore implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, Queueable;

    public int $tries = 1;

    public int $timeout = 45;

    public int $uniqueFor = 600;

    public function __construct(public readonly string $id) {}

    public function uniqueId(): string
    {
        return $this->id;
    }

    public static function due(array $record): bool
    {
        return ! empty($record['authorized']) && isset($record['next']) && $record['next'] <= now()->timestamp;
    }

    public function handle(): void
    {
        $id = $this->id;
        $path = ScoreRecord::path($id);
        // Consume consent for this run before any network call. An interruption
        // leaves the schedule paused, never replayed by a queue retry.
        $shareFindings = false;
        $scan = Cache::lock('publish:'.$id, 10)->block(3, function () use ($path, $id, &$shareFindings) {
            if (! is_file($path) || ! self::due($record = File::json($path))) {
                return null;
            }
            $shareFindings = isset($record['findings']);
            $host = parse_url($record['url'], PHP_URL_HOST);
            if (! Cache::add('daily-host:'.hash('sha256', $host), true, 60)) {
                return null;
            }
            $record['running'] = (string) Str::uuid();
            $record['started'] = now()->timestamp;
            unset($record['next']);
            ScoreRecord::save($id, $record);

            return WebsiteScan::create([
                'id' => $record['running'], 'url' => $record['url'], 'access_token_hash' => hash('sha256', Str::random(64)),
                'status' => 'queued', 'results' => ['stage' => 'queued', 'public_read_contract' => 2], 'expires_at' => now()->addHour(),
            ]);
        });
        if (! $scan) {
            return;
        }
        RunWebsiteScan::dispatchSync($scan->id);
        $fresh = ScoreRecord::measure($scan->refresh(), $id, $shareFindings);
        Cache::lock('publish:'.$id, 10)->block(3, function () use ($path, $id, $scan, $fresh) {
            if (! is_file($path)) {
                return;
            }
            $prior = File::json($path);
            if (($prior['running'] ?? null) !== $scan->id) {
                return;
            }
            if ($fresh && $fresh['authorized'] && $fresh['time'] > $prior['time']) {
                ScoreRecord::save($id, $fresh + ['next' => now()->timestamp + 86400]);
            } else {
                unset($prior['running'], $prior['started']);
                $prior['authorized'] = false;
                ScoreRecord::save($id, $prior);
            }
        });
    }
}
