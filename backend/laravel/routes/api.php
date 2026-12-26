<?php

use App\Http\Controllers\BrowserScanController;
use App\Http\Controllers\CloudController;
use App\Http\Controllers\PublicScoreController;
use App\Http\Controllers\WebsiteScanController;
use App\Jobs\RunBrowserScan;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Support\Facades\Route;

Route::get('/v1/health', fn () => response()->json(['service' => 'release-checklist-api', 'scan_api' => true, 'public_read_contract' => 2]));
Route::post('/v1/scans', fn () => response()->json(['message' => 'Reload Checklist to review public reads.'], 409));
Route::post('/v2/scans', [WebsiteScanController::class, 'store'])->middleware('throttle:scan-create');
Route::get('/v1/scans/{scan}', [WebsiteScanController::class, 'show'])->middleware('throttle:scan-poll');

Route::delete('/v1/scans/{scan}', [WebsiteScanController::class, 'cancel'])->middleware('throttle:scan-cancel');

Route::prefix('cloud')->middleware(EncryptCookies::class)->group(function (): void {
    Route::post('/{action}', [CloudController::class, 'handle'])->whereIn('action', ['session', 'login', 'logout', 'load', 'save', 'create-repository']);
    Route::get('/callback/{provider}', [CloudController::class, 'callback'])->whereIn('provider', ['github', 'google']);
});

Route::post('/v2/scans/{scan}/publish', [PublicScoreController::class, 'publish'])->middleware('throttle:scan-poll');
Route::delete('/v2/scores/{id}', [PublicScoreController::class, 'remove'])->where('id', '[a-f0-9]{64}')->middleware('throttle:scan-cancel');
Route::post('/v2/scores/{id}/schedule', [PublicScoreController::class, 'schedule'])->where('id', '[a-f0-9]{64}')->middleware('throttle:scan-cancel');

Route::get('/v2/browser', fn () => response()->json(['enabled' => RunBrowserScan::available()], 200, ['Cache-Control' => 'no-store']));
Route::post('/v2/scans/{scan}/browser', [BrowserScanController::class, 'store'])->middleware('throttle:scan-create');
Route::post('/v2/browser/claim', [BrowserScanController::class, 'claim'])->middleware('throttle:30,1');
