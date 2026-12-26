<?php

namespace Tests\Feature;

use App\Models\WebsiteScan;
use App\ScoreRecord;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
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
        foreach (['daily-host:old', 'publication:old', 'revoked:old', 'unrelated'] as $key) {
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
        $this->get($page)->assertOk()->assertSee($first->url)->assertSee('50%')->assertSee('67% automated coverage')->assertDontSee('Individual results')->assertDontSee('private sample')->assertDontSee($key);
        $next = $this->fixture($time + 1);
        $report = $next->results;
        $report['checks'][1]['status'] = 'pass';
        $next->update(['results' => $report]);
        $this->postJson('/api/v2/scans/'.$next->id.'/publish', ['time' => $time + 1, 'findings' => true] + $body, $headers)->assertOk()->assertJsonPath('id', $id);
        $this->postJson($endpoint, $body, $headers)->assertConflict();
        $this->get($page)->assertSee('Individual results')->assertSee('description')->assertDontSee('private sample');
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

    public function test_schedule_requires_consent_and_renews_only_with_matching_page_header(): void
    {
        Http::preventStrayRequests();
        config(['services.website_auditor.url' => 'http://auditor.test']);
        $time = now()->timestamp - 2;
        $key = bin2hex(random_bytes(32));
        $scan = $this->fixture($time);
        $id = hash('sha256', $key."\n".$scan->url);
        $endpoint = '/api/v2/scores/'.$id.'/schedule';
        $auth = ['Authorization' => 'Bearer '.$key];
        $body = ['url' => $scan->url, 'publish' => true, 'daily' => true, 'findings' => true];
        $publish = fn ($s) => $this->postJson('/api/v2/scans/'.$s->id.'/publish', ['time' => $s->results['checked_at_unix']] + $body, ['Authorization' => 'Bearer secret', 'X-Publication-Key' => $key])->assertOk();
        $publish($scan);
        $this->postJson($endpoint, $body, $auth)->assertStatus(422);
        $scan = $this->fixture($time + 1);
        $report = $scan->results;
        $proof = ['key' => 'daily_rescan', 'status' => 'manual', 'evidence' => $id, 'label' => 'Proof', 'details' => 'Fixture'];
        $report['checks'][] = $proof;
        $scan->update(['results' => $report]);
        $publish($scan);
        $page = '/scores/'.$id;
        $this->get($page)->assertDontSee('Daily updates enabled');
        $this->postJson($endpoint, $body, ['Authorization' => 'Bearer '.str_repeat('a', 64)])->assertForbidden();
        $this->postJson($endpoint, ['publish' => false] + $body, $auth)->assertStatus(422);
        $this->postJson($endpoint, $body, $auth)->assertOk()->assertJsonPath('daily', true);
        $this->postJson($endpoint, ['daily' => false], $auth)->assertOk()->assertJsonPath('daily', false);
        $this->postJson($endpoint, $body, $auth)->assertOk();
        $this->artisan('scores:refresh')->assertSuccessful();
        Http::assertNothingSent();
        $sequence = Http::fakeSequence('http://auditor.test/v2/scan');
        foreach ([true, false] as $allowed) {
            $this->travel(25)->hours();
            $check = fn ($key) => ['key' => $key, 'label' => 'Test', 'details' => 'Fixture', 'status' => 'pass'];
            foreach (['robots', 'page'] as $step) {
                $events = [['stage' => $step]];
                if ($step === 'robots') {
                    $events[] = ['stage' => 'policy', 'checks' => [$check('c015')]];
                } else {
                    $events[] = ['stage' => 'headers', 'checks' => $allowed ? [$check('https'), $proof] : [$check('https')]];
                    $events[] = ['stage' => 'html', 'checks' => [$check('title')]];
                }
                $events[] = ['stage' => 'done', 'checked_at_unix' => now()->timestamp, 'duration_ms' => 1, 'count' => $step === 'robots' ? 1 : ($allowed ? 3 : 2)];
                $stream = '';
                foreach ($events as $i => $event) {
                    $stream .= json_encode(['version' => 2, 'seq' => $i + 1] + $event)."\n";
                }
                $sequence->push($stream);
            }
            $this->artisan('scores:refresh')->assertSuccessful();
            $result = $this->get($page)->assertOk()->assertSee('100%');
            if ($allowed) {
                $result->assertSee('Daily updates enabled')->assertSee('Individual results')->assertSee('100% automated coverage');
            } else {
                $result->assertDontSee('Daily updates enabled');
            }
        }
        $this->travel(25)->hours();
        $this->artisan('scores:refresh')->assertSuccessful();
        Http::assertSentCount(4);
    }

    public function test_stop_or_delete_during_robots_prevents_page_request(): void
    {
        Http::preventStrayRequests();
        config(['services.website_auditor.url' => 'http://auditor.test']);
        $url = 'https://sample.example/about';
        $key = bin2hex(random_bytes(32));
        $id = hash('sha256', $key."\n".$url);
        $auth = ['Authorization' => 'Bearer '.$key];
        $api = '/api/v2/scores/'.$id;
        File::ensureDirectoryExists(dirname(ScoreRecord::path($id)));
        $delete = false;
        Http::fake(function () use (&$delete, $api, $auth, $url) {
            if ($delete) {
                $this->deleteJson($api, ['url' => $url], $auth)->assertOk();
            } else {
                $this->postJson($api.'/schedule', ['daily' => false], $auth)->assertOk();
            }

            return Http::response('{"version":2,"seq":1,"stage":"robots"}'."\n"
                .'{"version":2,"seq":2,"stage":"policy","checks":[{"key":"c015","label":"Policy","details":"Fixture","status":"pass"}]}'."\n"
                .'{"version":2,"seq":3,"stage":"done","duration_ms":1,"checked_at_unix":1,"count":1}'."\n");
        });
        foreach ([false, true] as $delete) {
            $this->travel(2)->minutes();
            ScoreRecord::save($id, ['url' => $url, 'authorized' => true, 'next' => now()->timestamp, 'time' => now()->timestamp - 86400, 'passed' => 1, 'total' => 2, 'excluded' => 0]);
            $this->artisan('scores:refresh')->assertSuccessful();
            $this->assertSame($delete ? 2 : 1, WebsiteScan::where('status', 'cancelled')->count());
            if ($delete) {
                $this->get('/scores/'.$id)->assertNotFound();
            } else {
                $this->get('/scores/'.$id)->assertSee('50%')->assertDontSee('Daily updates enabled');
            }
        }
        Http::assertSentCount(2);
    }

    public function test_interruption_is_visible_without_replaying_reads(): void
    {
        Http::preventStrayRequests();
        $id = str_repeat('a', 64);
        File::ensureDirectoryExists(dirname(ScoreRecord::path($id)));
        ScoreRecord::save($id, ['url' => 'https://sample.example/', 'authorized' => true, 'running' => (string) Str::uuid(),
            'started' => now()->timestamp, 'time' => now()->timestamp - 86400, 'passed' => 1, 'total' => 2, 'excluded' => 0]);
        $this->get('/scores/'.$id)->assertSee('Daily refresh pending');
        $this->travel(2)->minutes();
        $this->artisan('scores:refresh')->assertSuccessful();
        $this->get('/scores/'.$id)->assertSee('Daily updates paused')->assertSee('50%');
        Http::assertNothingSent();
    }

    public function test_republish_preserves_live_refresh_only(): void
    {
        Http::preventStrayRequests();
        File::ensureDirectoryExists(dirname(ScoreRecord::path('')));
        foreach ([0, 120] as $age) {
            $scan = $this->fixture(now()->timestamp);
            $key = bin2hex(random_bytes(32));
            $id = hash('sha256', $key."\n".$scan->url);
            $report = $scan->results;
            $report['checks'][] = ['key' => 'daily_rescan', 'status' => 'manual', 'evidence' => $id];
            $scan->update(['results' => $report]);
            ScoreRecord::save($id, ['url' => $scan->url, 'authorized' => true, 'running' => (string) Str::uuid(),
                'started' => now()->timestamp - $age, 'time' => now()->timestamp - 86400, 'passed' => 1, 'total' => 2, 'excluded' => 0]);
            $this->postJson('/api/v2/scans/'.$scan->id.'/publish', ['time' => $report['checked_at_unix'], 'url' => $scan->url, 'publish' => true],
                ['Authorization' => 'Bearer secret', 'X-Publication-Key' => $key])->assertOk();
            $record = File::json(ScoreRecord::path($id));
            $this->assertSame($age === 0, isset($record['next']));
            $this->assertArrayNotHasKey('running', $record);
        }
        Http::assertNothingSent();
    }
}
