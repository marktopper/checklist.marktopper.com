<?php

use App\Http\Controllers\PublicScoreController;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

Route::withoutMiddleware([StartSession::class, ShareErrorsFromSession::class, ValidateCsrfToken::class])->group(function (): void {
    Route::get('/scores/{id}', [PublicScoreController::class, 'page'])->where('id', '[a-f0-9]{64}');
    Route::get('/badges/{id}.svg', [PublicScoreController::class, 'badge'])->where('id', '[a-f0-9]{64}');
    Route::get('/readiness/{script}.js', fn (string $script) => response()->file(
        base_path('../../readiness/'.$script.'.js'),
        ['Content-Type' => 'text/javascript; charset=utf-8'],
    ))->whereIn('script', ['hosted', 'catalogue', 'contracts', 'register', 'owner', 'documents', 'scope', 'original', 'evidence', 'cards', 'browser-report', 'rules', 'recommendations']);
    Route::get('/sync.js', fn () => response()->file(base_path('../../sync.js'), ['Content-Type' => 'text/javascript; charset=utf-8']));
    Route::get('/', fn () => response()->file(base_path('../../index.html'), ['Cache-Control' => 'public, no-cache']));
    Route::get('/app.js', fn () => response()->file(base_path('../../app.js'), ['Content-Type' => 'text/javascript; charset=utf-8']));
    Route::get('/styles.css', fn () => response()->file(base_path('../../styles.css'), ['Content-Type' => 'text/css; charset=utf-8']));
    Route::get('/inter.woff2', fn () => response()->file(base_path('../../inter.woff2'), ['Content-Type' => 'font/woff2']));
});
