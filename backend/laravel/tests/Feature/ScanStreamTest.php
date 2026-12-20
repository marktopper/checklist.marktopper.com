<?php

namespace Tests\Feature;

use App\Jobs\RunWebsiteScan;
use App\Models\WebsiteScan;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ScanStreamTest extends TestCase
{
    use RefreshDatabase;

    private function queueScan(): array
    {
        Queue::fake();
        config(['services.website_auditor.url' => 'http://auditor.test']);
        Http::preventStrayRequests();
        $job = $this->postJson('/api/v2/scans', [
            'url' => 'https://sample.example/about',
            'public_read' => true,
        ])->assertAccepted()->json();

        return [WebsiteScan::findOrFail($job['id']), ['Authorization' => 'Bearer '.$job['token']]];
    }

    private function batch(int $seq, int $first, int $last): array
    {
        return ['seq' => $seq, 'stage' => $seq === 2 ? 'headers' : 'html', 'checks' => array_map(fn ($i) => [
            'key' => 'c'.$i, 'status' => 'pass', 'label' => 'Test', 'details' => 'Fixture',
        ], range($first, $last))];
    }

    private function runStream(WebsiteScan $scan, array $events): void
    {
        $body = implode('', array_map(fn ($event) => json_encode($event + ['version' => 2])."\n", $events));
        $policy = '{"version":2,"seq":1,"stage":"robots"}'."\n"
            .'{"version":2,"seq":2,"stage":"policy","checks":[{"key":"c015","label":"Policy","details":"Fixture","status":"pass"}]}'."\n"
            .'{"version":2,"seq":3,"stage":"done","duration_ms":1,"checked_at_unix":1,"count":1}'."\n";
        Http::fakeSequence('http://auditor.test/v2/scan')->push($policy)->push($body);
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
    }

    public function test_private_cancellation_is_terminal_even_after_queue_redelivery(): void
    {
        [$scan, $auth] = $this->queueScan();
        $path = '/api/v1/scans/'.$scan->id;
        $this->deleteJson($path)->assertNotFound();
        $this->deleteJson($path, [], $auth)->assertOk()->assertJsonPath('status', 'cancelled');
        $job = new RunWebsiteScan($scan->id);
        $job->handle(app(Factory::class));
        $job->failed(null);
        Http::assertNothingSent();
        $this->assertSame('cancelled', $scan->refresh()->status);
        $this->travel(61)->minutes();
        $this->getJson($path, $auth)->assertGone();
    }

    public function test_cancellation_during_a_request_wins_over_late_results(): void
    {
        [$scan, $auth] = $this->queueScan();
        Http::fake(function () use ($auth, $scan) {
            $this->deleteJson('/api/v1/scans/'.$scan->id, [], $auth)->assertOk();

            return Http::response('{"version":2,"stage":"robots","seq":1}'."\n"
                .'{"version":2,"seq":2,"stage":"policy","checks":[{"key":"c015","label":"Policy","details":"Fixture","status":"pass"}]}'."\n"
                .'{"version":2,"seq":3,"stage":"done","duration_ms":1,"checked_at_unix":1,"count":1}'."\n");
        });
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        $this->assertSame('cancelled', $scan->refresh()->status);
        Http::assertSentCount(1);
    }

    public function test_versioned_batches_retain_flat_legacy_results_and_request_history(): void
    {
        [$scan, $auth] = $this->queueScan();
        $this->runStream($scan, [
            ['seq' => 1, 'stage' => 'page'],
            ['stage' => 'heartbeat'],
            $this->batch(2, 1, 24), $this->batch(3, 25, 40),
            ['seq' => 4, 'stage' => 'done', 'count' => 40, 'duration_ms' => 20, 'checked_at_unix' => time()],
        ]);
        $this->getJson('/api/v1/scans/'.$scan->id, $auth)->assertOk()->assertJsonCount(30, 'results.checks');
        $this->getJson('/api/v1/scans/'.$scan->id, $auth + ['X-Checklist-Report' => '2'])
            ->assertOk()->assertJsonPath('status', 'completed')
            ->assertJsonPath('results.requests', ['robots', 'page'])->assertJsonCount(41, 'results.checks');
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        Http::assertSentCount(2);
    }

    public function test_unreachable_auditor_does_not_claim_a_destination_response(): void
    {
        [$scan] = $this->queueScan();
        Http::fake(['http://auditor.test/v2/scan' => Http::response('', 503)]);
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        $this->assertSame('failed', $scan->refresh()->status);
        $this->assertSame([], $scan->results['requests']);
        $this->assertSame('robots', $scan->results['reserved']);
        Http::assertSentCount(1);
    }

    public function test_pre_upgrade_queue_has_no_authorization_for_public_reads(): void
    {
        [$scan] = $this->queueScan();
        $scan->update(['results' => null]);
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        Http::assertNothingSent();
        $this->assertSame('failed', $scan->refresh()->status);
    }

    public function test_interrupted_worker_does_not_repeat_public_reads(): void
    {
        [$scan] = $this->queueScan();
        $partial = ['stage' => 'headers', 'checks' => $this->batch(2, 1, 3)['checks']];
        $scan->update(['status' => 'running', 'results' => $partial]);
        $job = new RunWebsiteScan($scan->id);
        $queue = $this->createMock(Job::class);
        $queue->method('attempts')->willReturn(2);
        $job->setJob($queue);
        $job->handle(app(Factory::class));
        Http::assertNothingSent();
        $this->assertSame('failed', $scan->refresh()->status);
        $this->assertSame($partial, $scan->results);
    }

    public function test_unclear_policy_cannot_dispatch_the_page(): void
    {
        [$scan] = $this->queueScan();
        Http::fake(['http://auditor.test/v2/scan' => Http::response(
            '{"version":2,"stage":"robots","seq":1}'."\n"
            .'{"version":2,"seq":2,"stage":"policy","checks":[{"key":"c015","label":"Policy","details":"Fixture","status":"unavailable"}]}'."\n"
            .'{"version":2,"failure":403}'."\n"
        )]);
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        Http::assertSentCount(1);
        $this->assertSame('failed', $scan->refresh()->status);
    }

    public function test_outdated_submission_requires_reload(): void
    {
        Queue::fake();
        $this->postJson('/api/v1/scans', ['url' => 'https://sample.example/'])->assertConflict();
        Queue::assertNothingPushed();
    }

    public static function invalidEvents(): array
    {
        return [
            'EOF' => [[]],
            'bad version' => [[['version' => 1, 'seq' => 3, 'stage' => 'page']]],
            'too large' => [[['seq' => 3, 'stage' => 'html', 'checks' => array_fill(0, 25, [])]]],
            'duplicate' => [[['seq' => 3, 'stage' => 'html', 'checks' => [['key' => 'c1', 'status' => 'pass', 'label' => 'Test', 'details' => 'Fixture']]]]],
            'missing batch' => [[['seq' => 4, 'stage' => 'page']]],
            'missing HTML' => [[['seq' => 3, 'stage' => 'done', 'count' => 2, 'duration_ms' => 1, 'checked_at_unix' => time()]]],
            'wrong count' => [[['seq' => 3, 'stage' => 'done', 'count' => 12, 'duration_ms' => 1, 'checked_at_unix' => time()]]],
            'refusal' => [[['failure' => 403]]],
        ];
    }

    #[DataProvider('invalidEvents')]
    public function test_bad_stream_keeps_partial_evidence_and_never_automatically_rechecks(array $tail): void
    {
        [$scan] = $this->queueScan();
        $this->runStream($scan, [['seq' => 1, 'stage' => 'page'], $this->batch(2, 1, 2), ...$tail]);
        $this->assertSame('failed', $scan->refresh()->status);
        $this->assertCount(3, $scan->results['checks']);
        (new RunWebsiteScan($scan->id))->handle(app(Factory::class));
        Http::assertSentCount(2);
    }

    public function test_expired_queue_and_late_failure_do_not_contact_the_auditor(): void
    {
        [$scan] = $this->queueScan();
        $this->travel(4)->minutes();
        $job = new RunWebsiteScan($scan->id);
        $job->handle(app(Factory::class));
        $this->assertSame('failed', $scan->refresh()->status);
        Http::assertNothingSent();
    }

    public static function rejectedUrls(): array
    {
        return array_map(fn ($url) => [$url], ['http://sample.example/', 'https://user@sample.example/',
            'https://sample.example/?private=1', 'https://sample.example/#fragment',
            'https://sample.example:8443/', 'https://sample.example/a/../b', 'https://sample.example/a%2Fb', []]);
    }

    #[DataProvider('rejectedUrls')]
    public function test_rejects_restricted_addresses_and_missing_confirmations(mixed $url): void
    {
        Queue::fake();
        $this->postJson('/api/v2/scans', ['url' => $url, 'public_read' => true])->assertUnprocessable();
        $this->postJson('/api/v2/scans', ['url' => 'https://sample.example/'])->assertUnprocessable();
        Queue::assertNothingPushed();
        $this->assertDatabaseCount('website_scans', 0);
    }
}
