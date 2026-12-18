<?php

use App\Http\Controllers\CloudController;
use App\Http\Controllers\WebsiteScanController;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Support\Facades\Route;

Route::get('/v1/health', fn () => response()->json(['service' => 'release-checklist-api', 'scan_api' => true]));
Route::post('/v1/scans', [WebsiteScanController::class, 'store'])->middleware('throttle:scan-create');
Route::get('/v1/scans/{scan}', [WebsiteScanController::class, 'show'])->middleware('throttle:scan-poll');

Route::prefix('cloud')->middleware(EncryptCookies::class)->group(function (): void {
    Route::post('/{action}', [CloudController::class, 'handle'])->whereIn('action', ['session', 'login', 'logout', 'load', 'save', 'create-repository']);
    Route::get('/callback/{provider}', [CloudController::class, 'callback'])->whereIn('provider', ['github', 'google']);
});
