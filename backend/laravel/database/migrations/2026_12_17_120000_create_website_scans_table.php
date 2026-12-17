<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('website_scans', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->text('url');
            $table->char('access_token_hash', 64);
            $table->string('status', 16)->index();
            $table->json('results')->nullable();
            $table->text('error_message')->nullable();
            $table->timestamp('expires_at')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        //
    }
};
