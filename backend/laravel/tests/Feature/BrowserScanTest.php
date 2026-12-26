<?php

namespace Tests\Feature;

use App\Jobs\RunBrowserScan;
use App\Models\WebsiteScan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\TestCase;

class BrowserScanTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    private string $start;

    private string $url = 'https://sample.example/';

    private array $headers;

    private array $body;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/browser-'.Str::uuid();
        $this->app->useStoragePath($this->dir);
        Http::preventStrayRequests();
        config(['services.render.url' => 'https://checklist-render.example.workers.dev', 'services.website_auditor.url' => 'http://auditor.test']);
        $scan = WebsiteScan::create(['id' => (string) Str::uuid(), 'url' => $this->url, 'access_token_hash' => hash('sha256', 'scan'),
            'status' => 'completed', 'expires_at' => now()->addHour(), 'results' => ['version' => 2, 'checked_at_unix' => now()->timestamp, 'requests' => ['robots', 'page'],
                'requested_url' => $this->url, 'final_url' => $this->url, 'checks' => [['key' => 'https', 'status' => 'pass']]]]);
        $this->start = '/api/v2/scans/'.$scan->id.'/browser';
        $this->body = ['consent' => true, 'url' => $this->url, 'profile' => 'mobile'];
        $this->headers = ['Authorization' => 'Bearer scan', 'X-Browser-Key' => str_repeat('a', 64)];
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    public function test_guarded_start_and_cancel(): void
    {
        Queue::fake();
        $this->postJson($this->start, $this->body)->assertNotFound();
        $this->postJson($this->start, ['consent' => false] + $this->body, $this->headers)->assertUnprocessable();
        $this->postJson($this->start, ['url' => 'https://another.example/'] + $this->body, $this->headers)->assertUnprocessable();
        Queue::assertNothingPushed();
        $this->travel(2)->minutes();
        $job = $this->postJson($this->start, $this->body, $this->headers)->assertAccepted()->json();
        $this->deleteJson('/api/v1/scans/'.$job['id'], [], ['Authorization' => 'Bearer '.$job['token']])->assertOk();
        Queue::assertPushed(RunBrowserScan::class, function ($queued) {
            $this->assertSame('browser', $queued->queue);
            $queued->handle();

            return true;
        });
        Http::assertNothingSent();
        config(['services.render.url' => '']);
        $this->postJson($this->start, $this->body, $this->headers)->assertStatus(503);
    }

    public function test_denied_ownership_does_not_render(): void
    {
        Http::fake(['http://auditor.test/v2/snapshot' => Http::response('', 403)]);
        $job = $this->postJson($this->start, $this->body, $this->headers)->assertAccepted()->json();
        $this->getJson('/api/v1/scans/'.$job['id'], ['Authorization' => 'Bearer '.$job['token']])->assertJsonPath('status', 'failed');
        Http::assertSentCount(1);
    }

    public function test_approved_private_counts_require_single_use_ticket(): void
    {
        $ticket = '';
        $digest = '';
        Http::fake(function ($req) use (&$ticket, &$digest) {
            if ($req->url() === 'http://auditor.test/v2/snapshot') {
                $this->assertSame(hash('sha256', str_repeat('a', 64)."\n".$this->url), $req['proof']);

                return Http::response([['url' => $this->url, 'body' => 'SECRET SNAPSHOT'.str_repeat('x', 2200000)]]);
            }
            if (str_ends_with($req->url(), '/ready')) {
                return Http::response('', 204);
            }
            $ticket = $req->header('Authorization')[0];
            $this->assertGreaterThan(2100000, strlen($req->body()));
            $digest = hash('sha256', $req->body());
            $this->postJson('/api/v2/browser/claim', ['digest' => $digest], ['Authorization' => $ticket])->assertOk();

            return Http::response(['rows' => array_map(fn ($id) => ['id' => $id, 'samples' => 2, 'issues' => 1, 'unknown' => 0, 'extra' => 'SECRET BODY'], [23, 44, 50, 51, 52, 53, 54, 55, 59, 60, 61, 73])]);
        });
        $job = $this->postJson($this->start, $this->body, $this->headers)->assertAccepted()->json();
        $path = '/api/v1/scans/'.$job['id'];
        $this->getJson($path, $this->headers)->assertNotFound();
        $this->getJson($path, ['Authorization' => 'Bearer '.$job['token']])->assertOk()->assertJsonPath('status', 'completed')->assertJsonCount(12, 'results.rows')->assertDontSee('SECRET');
        $this->postJson('/api/v2/browser/claim', ['digest' => $digest], ['Authorization' => $ticket])->assertNotFound();
        $this->postJson('/api/v2/scans/'.$job['id'].'/publish', ['url' => $this->url, 'publish' => true], ['Authorization' => 'Bearer '.$job['token'], 'X-Publication-Key' => str_repeat('c', 64)])->assertUnprocessable();
        Http::assertSentCount(3);
    }

    public function test_unavailable_browser_does_not_consume_a_reservation(): void
    {
        Http::fake(['http://auditor.test/v2/snapshot' => Http::response([]), '*/ready' => Http::response('', 503)]);
        $job = $this->postJson($this->start, $this->body, $this->headers)->assertAccepted()->json();
        $this->getJson('/api/v1/scans/'.$job['id'], ['Authorization' => 'Bearer '.$job['token']])
            ->assertJsonPath('status', 'failed')->assertSee('Free browser capacity unavailable');
        Http::assertSentCount(2);
        $this->assertFileDoesNotExist(storage_path('app/public-scores/.render-budget.json'));
    }

    public function test_daily_reservations_fail_closed_before_provider_launch(): void
    {
        $path = storage_path('app/public-scores/.render-budget.json');
        File::ensureDirectoryExists(dirname($path));
        File::put($path, json_encode(['date' => now('UTC')->toDateString(), 'used' => 6]));
        Http::fake(['http://auditor.test/v2/snapshot' => Http::response([['url' => $this->url]])]);
        $job = $this->postJson($this->start, $this->body, $this->headers)->assertAccepted()->json();
        $this->getJson('/api/v1/scans/'.$job['id'], ['Authorization' => 'Bearer '.$job['token']])
            ->assertJsonPath('status', 'failed')->assertSee('daily hosted browser allowance');
        Http::assertNothingSent();
    }
}
