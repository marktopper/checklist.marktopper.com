<?php

namespace Tests\Feature;

use App\Jobs\RunWebsiteScan;
use App\Models\WebsiteScan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\TestCase;

class WebsiteScanApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_queues_a_public_web_scan_and_returns_a_private_polling_token(): void
    {
        Queue::fake();

        $response = $this->postJson('/api/v2/scans', [
            'public_read' => true,
            'url' => 'https://example.com/',
        ]);

        $response->assertAccepted()
            ->assertJsonStructure(['id', 'token', 'status'])
            ->assertJsonPath('status', 'queued');

        $scan = WebsiteScan::query()->findOrFail($response->json('id'));
        $this->assertSame('https://example.com/', $scan->url);
        $this->assertNotSame($response->json('token'), $scan->access_token_hash);
        $this->assertTrue(hash_equals($scan->access_token_hash, hash('sha256', $response->json('token'))));
        Queue::assertPushed(RunWebsiteScan::class);

        $this->getJson('/api/v1/scans/'.$scan->id, [
            'Authorization' => 'Bearer '.$response->json('token'),
        ])->assertOk()->assertJsonPath('status', 'queued');
    }

    public function test_scan_results_are_not_readable_without_the_one_time_token(): void
    {
        $scan = WebsiteScan::query()->create([
            'id' => (string) Str::uuid(),
            'url' => 'https://example.com/',
            'access_token_hash' => hash('sha256', 'the-correct-token'),
            'status' => 'completed',
            'results' => ['checks' => []],
            'expires_at' => now()->addHour(),
        ]);

        $this->getJson('/api/v1/scans/'.$scan->id, [
            'Authorization' => 'Bearer the-wrong-token',
        ])->assertNotFound();
    }

    public function test_scan_requests_reject_non_http_urls(): void
    {
        $this->postJson('/api/v2/scans', ['url' => 'file:///etc/passwd'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('url');
    }
}
