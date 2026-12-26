<?php

use App\Jobs\RefreshScore;
use App\Models\WebsiteScan;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::call(fn () => WebsiteScan::query()->where('expires_at', '<=', now())->delete())->everyFiveMinutes();

Artisan::command('scores:prune', function () {
    if (config('cache.default') !== 'database') {
        return;
    }
    $prefix = config('cache.prefix');
    DB::connection(config('cache.stores.database.connection'))
        ->table(config('cache.stores.database.table'))
        ->where('expiration', '<=', now()->timestamp)
        ->where(fn ($query) => $query->where('key', 'like', $prefix.'publication:%')
            ->orWhere('key', 'like', $prefix.'daily-host:%')
            ->orWhere('key', 'like', $prefix.'revoked:%'))
        ->delete();
})->purpose('Remove expired score publication and revocation markers')->everyFiveMinutes();

Artisan::command('scores:refresh', function () {
    $directory = storage_path('app/public-scores');
    if (! is_dir($directory)) {
        return;
    }
    $hosts = [];
    foreach (new DirectoryIterator($directory) as $file) {
        if (! preg_match('/^([a-f0-9]{64})\.json$/D', $file->getFilename(), $match)) {
            continue;
        }
        $record = json_decode((string) @file_get_contents($file->getPathname()), true);
        if (! is_array($record) || ! RefreshScore::due($record)) {
            continue;
        }
        $host = parse_url($record['url'], PHP_URL_HOST);
        if (isset($hosts[$host])) {
            continue;
        }
        RefreshScore::dispatch($match[1]);
        $hosts[$host] = true;
        if (count($hosts) >= 5) {
            break;
        }
    }
})->purpose('Queue due, owner-authorized public score updates')->everyMinute()->withoutOverlapping(5);
