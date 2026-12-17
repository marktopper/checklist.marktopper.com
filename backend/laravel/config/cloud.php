<?php

return [
    'google' => [
        'id' => env('GOOGLE_CLIENT_ID'),
        'secret' => env('GOOGLE_CLIENT_SECRET'),
    ],
    'github' => [
        'id' => env('GITHUB_CLIENT_ID'),
        'secret' => env('GITHUB_CLIENT_SECRET'),
        'slug' => env('GITHUB_APP_SLUG'),
    ],
];
