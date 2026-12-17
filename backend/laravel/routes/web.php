<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->file(base_path('../../index.html')));
Route::get('/app.js', fn () => response()->file(base_path('../../app.js'), ['Content-Type' => 'text/javascript; charset=utf-8']));
Route::get('/styles.css', fn () => response()->file(base_path('../../styles.css'), ['Content-Type' => 'text/css; charset=utf-8']));
Route::get('/inter.woff2', fn () => response()->file(base_path('../../inter.woff2'), ['Content-Type' => 'font/woff2']));
