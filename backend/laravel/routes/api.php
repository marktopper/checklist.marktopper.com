<?php

use App\Http\Controllers\WebsiteScanController;
use Illuminate\Support\Facades\Route;

Route::get('/v1/health', fn () => response()->json(['service' => 'release-checklist-api', 'scan_api' => true]));
Route::post('/v1/scans', [WebsiteScanController::class, 'store'])->middleware('throttle:scan-create');
Route::get('/v1/scans/{scan}', [WebsiteScanController::class, 'show'])->middleware('throttle:scan-poll');
