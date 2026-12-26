<?php

namespace Tests\Feature;

use App\Models\WebsiteScan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

class PublicScoreTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/score-'.Str::uuid();
        $this->app->useStoragePath($this->dir);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    private function fixture(int $time): WebsiteScan
    {
        $url = 'https://sample.example/about';

        return WebsiteScan::create([
            'id' => (string) Str::uuid(), 'url' => $url, 'access_token_hash' => hash('sha256', 'secret'),
            'status' => 'completed', 'expires_at' => now()->addHour(),
            'results' => ['version' => 2, 'requests' => ['robots', 'page'], 'checked_at_unix' => $time,
                'requested_url' => $url, 'final_url' => $url, 'checks' => [
                    ['key' => 'https', 'status' => 'pass', 'details' => 'private sample'],
                    ['key' => 'description', 'status' => 'warning'], ['key' => 'alt', 'status' => 'manual'],
                ]],
        ]);
    }

    public function test_pruning_only_removes_expired_publication_markers(): void
    {
        config(['cache.default' => 'database']);
        foreach (['publication:old', 'revoked:old', 'unrelated'] as $key) {
            Cache::put($key, true, 60);
        }
        Cache::put('revoked:active', true, 7200);
        $this->travel(2)->minutes();
        $this->artisan('scores:prune')->assertSuccessful();
        $this->assertEqualsCanonicalizing([config('cache.prefix').'unrelated', config('cache.prefix').'revoked:active'], DB::table('cache')->pluck('key')->all());
    }

    public function test_publish_update_age_and_remove(): void
    {
        $time = time() - 10;
        $first = $this->fixture($time);
        $key = bin2hex(random_bytes(32));
        $headers = ['Authorization' => 'Bearer secret', 'X-Publication-Key' => $key];
        $body = ['url' => $first->url, 'time' => $time, 'publish' => true, 'percent' => 100];
        $endpoint = '/api/v2/scans/'.$first->id.'/publish';
        $this->postJson($endpoint, $body)->assertNotFound();
        $this->postJson($endpoint, ['publish' => false] + $body, $headers)->assertStatus(422);
        $this->postJson($endpoint, ['url' => 'https://wrong.example/'] + $body, $headers)->assertStatus(422);
        $id = $this->postJson($endpoint, $body, $headers)->assertOk()->json('id');
        $this->assertSame(hash('sha256', $key."\n".$first->url), $id);
        $this->postJson($endpoint, $body, ['X-Publication-Key' => bin2hex(random_bytes(32))] + $headers)->assertConflict();
        $badge = '/badges/'.$id.'.svg';
        $page = '/scores/'.$id;
        $this->get($badge)->assertOk()->assertHeader('Content-Type', 'image/svg+xml')->assertSee('50%');
        $this->get($page)->assertOk()->assertSee($first->url)->assertSee('50%')->assertDontSee('private sample')->assertDontSee($key);
        $next = $this->fixture($time + 1);
        $report = $next->results;
        $report['checks'][1]['status'] = 'pass';
        $next->update(['results' => $report]);
        $this->postJson('/api/v2/scans/'.$next->id.'/publish', ['time' => $time + 1] + $body, $headers)->assertOk()->assertJsonPath('id', $id);
        $this->postJson($endpoint, $body, $headers)->assertConflict();
        $this->travel(2)->days();
        WebsiteScan::query()->delete();
        $this->get($badge)->assertSee('100%')->assertSee('Past scan');
        $this->get($page)->assertSee('Historical website scan');
        $this->deleteJson('/api/v2/scores/'.$id, ['url' => $first->url], $headers)->assertForbidden();
        $this->deleteJson('/api/v2/scores/'.$id, ['url' => $first->url], ['Authorization' => 'Bearer '.$key])->assertOk();
        $this->get($badge)->assertNotFound();
        $this->get($page)->assertNotFound();
    }

    public function test_removal_before_delayed_publication_revokes_the_pending_link(): void
    {
        $scan = $this->fixture(time());
        $key = bin2hex(random_bytes(32));
        $id = hash('sha256', $key."\n".$scan->url);
        $body = ['url' => $scan->url, 'time' => $scan->results['checked_at_unix'], 'publish' => true];
        $this->deleteJson('/api/v2/scores/'.$id, ['url' => $scan->url], ['Authorization' => 'Bearer '.$key])->assertOk();
        $this->postJson('/api/v2/scans/'.$scan->id.'/publish', $body, [
            'Authorization' => 'Bearer secret', 'X-Publication-Key' => $key,
        ])->assertConflict();
        $this->get('/scores/'.$id)->assertNotFound();
    }

    public function test_rejects_incomplete_or_expired_reports(): void
    {
        $time = time();
        $scan = $this->fixture($time);
        $headers = ['Authorization' => 'Bearer secret', 'X-Publication-Key' => bin2hex(random_bytes(32))];
        $body = ['time' => $time, 'url' => $scan->url, 'publish' => true];
        $endpoint = '/api/v2/scans/'.$scan->id.'/publish';
        $original = $scan->results;
        foreach ([['partial' => true], ['requests' => ['robots']], ['checks' => [['key' => 'source', 'status' => 'unavailable']]], ['checks' => []]] as $change) {
            $scan->update(['results' => $change + $original]);
            $this->postJson($endpoint, $body, $headers)->assertStatus(422);
        }
        $scan->update(['results' => $original, 'expires_at' => now()->subMinute()]);
        $this->postJson($endpoint, $body, $headers)->assertGone();
    }
}
