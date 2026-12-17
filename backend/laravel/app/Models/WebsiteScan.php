<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WebsiteScan extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'url',
        'access_token_hash',
        'status',
        'results',
        'error_message',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'results' => 'array',
            'expires_at' => 'datetime',
        ];
    }
}
