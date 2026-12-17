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
        RateLimiter::for('scan-create', fn (Request $request) => Limit::perMinute(5)->by('scan-create:'.$request->ip()));
        RateLimiter::for('scan-poll', fn (Request $request) => Limit::perMinute(35)->by('scan-poll:'.$request->ip()));
    }
}
