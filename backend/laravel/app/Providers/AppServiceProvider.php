<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('scan-create', function (Request $request) {
            $url = $request->input('url');
            $host = is_string($url) ? parse_url(substr($url, 0, 2048), PHP_URL_HOST) : null;

            return [
                Limit::perMinute(5)->by('scan-create:'.$request->ip()),
                Limit::perMinute(3)->by('scan-host:'.hash('sha256', strtolower((string) $host))),
                Limit::perMinute(30)->by('scan-service'),
            ];
        });
        RateLimiter::for('scan-cancel', fn (Request $request) => Limit::perMinute(20)->by('scan-cancel:'.$request->ip()));
        RateLimiter::for('scan-poll', fn (Request $request) => Limit::perMinute(90)->by('scan-poll:'.$request->ip()));
    }
}
