<?php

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
            ->orWhere('key', 'like', $prefix.'revoked:%'))
        ->delete();
})->purpose('Remove expired score publication and revocation markers')->everyFiveMinutes();
