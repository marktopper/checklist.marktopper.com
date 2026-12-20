<?php

namespace App\Jobs;

use App\Models\WebsiteScan;
use GuzzleHttp\Psr7\Utils;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Http\Message\StreamInterface;
use Throwable;
use UnexpectedValueException;

class RunWebsiteScan implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;

    public int $timeout = 35;

    public bool $failOnTimeout = true;

    public function __construct(public readonly string $scanId) {}

    public function handle(HttpFactory $http): void
    {
        $scan = WebsiteScan::query()->find($this->scanId);
        if (! $scan || $scan->expires_at->isPast()) {
            return;
        }

        // A redelivery after worker loss must never replay a public request.
        if ($scan->status === 'running' && $this->attempts() > 1) {
            $this->failed(null);

            return;
        }
        if ($scan->status !== 'queued' || ($scan->results['public_read_contract'] ?? null) !== 2
            || $scan->created_at->lt(now()->subMinutes(3))) {
            if ($scan->status === 'queued') {
                $this->failed(null);
            }

            return;
        }
        if (! WebsiteScan::query()->whereKey($scan->id)->where('status', 'queued')
            ->update(['status' => 'running', 'results' => json_encode(['stage' => 'connecting'])])) {
            return;
        }

        try {
            $checks = [];
            $bytes = 0;
            foreach (['robots', 'page'] as $step) {
                // Claim each outbound read separately. A cancelled job cannot start its next read.
                if (! $this->write('running', [
                    'version' => 2, 'stage' => $step, 'checks' => array_values($checks),
                    'requests' => $step === 'robots' ? [] : ['robots'], 'reserved' => $step,
                ])) {
                    return;
                }
                $response = $http->withToken((string) config('services.website_auditor.token'))
                    ->withOptions(['stream' => true, 'read_timeout' => 14, 'allow_redirects' => false])
                    ->connectTimeout(2)
                    ->timeout(15)
                    ->post(rtrim((string) config('services.website_auditor.url'), '/').'/v2/scan', [
                        'url' => $scan->url,
                        'stage' => $step,
                    ]);
                $stream = $response->toPsrResponse()->getBody();
                try {
                    if (! $response->ok()) {
                        throw new UnexpectedValueException('Auditor unavailable.');
                    }
                    if (! $this->readEvents($scan, $stream, $step, $checks, $bytes)) {
                        return;
                    }
                } finally {
                    $stream->close();
                }
            }
        } catch (Throwable $e) {
            $this->failed($e);
        }
    }

    private function readEvents(WebsiteScan $scan, StreamInterface $stream, string $step, array &$checks, int &$bytes): bool
    {
        $sequence = 0;
        $before = count($checks);
        $previous = null;
        $requests = $step === 'robots' ? ['robots'] : ['robots', 'page'];
        for ($i = 0; $i < 64 && ! $stream->eof(); $i++) {
            $line = Utils::readLine($stream, 131072);
            $bytes += strlen($line);
            if ($bytes > 524288 || ! str_ends_with($line, "\n")) {
                break;
            }
            $event = json_decode($line, true, 16, JSON_THROW_ON_ERROR);
            if (($event['version'] ?? null) !== 2) {
                break;
            }
            if (($event['stage'] ?? null) === 'heartbeat') {
                if (! WebsiteScan::query()->whereKey($scan->id)->where('status', 'running')->exists()) {
                    return false;
                }

                continue;
            }
            if (isset($event['failure'])) {
                $this->write('failed', null, match ($event['failure']) {
                    400 => 'Use a public HTTPS page on its standard port.',
                    403 => 'The site declined access or its crawler rules were unclear. Use local evidence.',
                    301 => 'Stopped at a redirect. Review the intended destination before a new check.',
                    default => 'The read timed out or the response could not be verified. Use local evidence.',
                });

                return false;
            }
            if (($event['seq'] ?? null) !== ++$sequence || $sequence > 24) {
                break;
            }
            $stage = $event['stage'] ?? null;
            if ($stage === 'done') {
                if ($previous !== ($step === 'robots' ? 'policy' : 'html')
                    || count($checks) <= $before || ! is_int($event['checked_at_unix'] ?? null)
                    || ! is_int($event['duration_ms'] ?? null)
                    || ($event['count'] ?? null) !== count($checks) - $before) {
                    break;
                }
                if ($step === 'robots') {
                    if (count($checks) !== 1 || ! in_array($checks['c015']['status'] ?? null, ['pass', 'not_detected'], true)) {
                        break;
                    }

                    return true;
                }
                $this->write('completed', [
                    'version' => 2,
                    'requested_url' => $scan->url,
                    'final_url' => $scan->url,
                    'checked_at_unix' => $event['checked_at_unix'],
                    'duration_ms' => $event['duration_ms'],
                    'checks' => array_values($checks),
                    'requests' => $requests,
                ]);

                return false;
            }
            if ($sequence === 1 && $stage === $step) {
                if (! $this->write('running', [
                    'version' => 2, 'stage' => $stage, 'seq' => $sequence,
                    'checks' => array_values($checks), 'requests' => $requests,
                ])) {
                    return false;
                }

                continue;
            }
            $allowed = match ($previous) {
                null => $step === 'robots' ? ['policy'] : ['headers'],
                'headers' => ['headers', 'html'],
                'html' => ['html'],
                default => [],
            };
            if ($sequence < 2 || ! in_array($stage, $allowed, true)) {
                break;
            }
            $previous = $stage;
            $this->appendBatch($checks, $event['checks'] ?? null);
            if (! $this->write('running', [
                'version' => 2, 'stage' => $stage, 'seq' => $sequence,
                'checks' => array_values($checks), 'requests' => $requests,
            ])) {
                return false;
            }
        }
        throw new UnexpectedValueException('Incomplete auditor stream.');
    }

    private function appendBatch(array &$checks, mixed $batch): void
    {
        if (! is_array($batch) || ! array_is_list($batch) || ! $batch || count($batch) > 24
            || count($checks) + count($batch) > 256) {
            throw new UnexpectedValueException('Invalid batch size.');
        }
        foreach ($batch as $item) {
            $key = $item['key'] ?? null;
            if (! is_string($key) || ! preg_match('/\A[a-z0-9_-]{1,80}\z/', $key) || isset($checks[$key])
                || ! is_string($item['label'] ?? null) || strlen($item['label']) > 160
                || ! is_string($item['details'] ?? null) || strlen($item['details']) > 2048
                || ! in_array($item['status'] ?? null, ['pass', 'fail', 'warning', 'manual', 'unavailable', 'not_detected', 'skipped', 'not_applicable'], true)
                || (isset($item['evidence']) && (! is_string($item['evidence']) || strlen($item['evidence']) > 512))
                || (isset($item['guide_url']) && (! is_string($item['guide_url']) || strlen($item['guide_url']) > 512 || ! str_starts_with($item['guide_url'], 'https://')))) {
                throw new UnexpectedValueException('Invalid auditor finding.');
            }
            $checks[$key] = array_intersect_key($item, array_flip(['key', 'label', 'details', 'status', 'evidence', 'guide_url']));
        }
    }

    private function write(string $status, ?array $results = null, ?string $message = null): bool
    {
        $values = ['status' => $status, 'error_message' => $message];
        if ($results !== null) {
            $results['checked_at_unix'] ??= now()->timestamp;
            $values['results'] = json_encode($results, JSON_THROW_ON_ERROR);
        }

        return (bool) WebsiteScan::query()->whereKey($this->scanId)
            ->where('status', 'running')->where('expires_at', '>', now())->update($values);
    }

    public function failed(?Throwable $exception): void
    {
        WebsiteScan::query()->whereKey($this->scanId)->whereIn('status', ['queued', 'running'])->update([
            'status' => 'failed',
            'error_message' => 'The scan was interrupted. Partial findings are retained. Retry to start a new check.',
        ]);
    }
}
