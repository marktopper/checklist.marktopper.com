<?php

namespace App\Jobs;

use App\Models\WebsiteScan;
use GuzzleHttp\Psr7\Utils;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Throwable;
use UnexpectedValueException;

class RunWebsiteScan implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;

    public int $timeout = 35;

    public function __construct(public readonly string $scanId) {}

    public function backoff(): array
    {
        return [3, 15];
    }

    /** @throws ConnectionException */
    public function handle(HttpFactory $http): void
    {
        $scan = WebsiteScan::query()->findOrFail($this->scanId);
        if ($scan->expires_at->isPast()) {
            $scan->delete();

            return;
        }

        $scan->update(['status' => 'running', 'results' => ['stage' => 'connecting'], 'error_message' => null]);

        $response = $http->withToken((string) config('services.website_auditor.token'))
            ->withOptions(['stream' => true, 'read_timeout' => 28, 'allow_redirects' => false])
            ->connectTimeout(2)
            ->timeout(28)
            ->post(rtrim((string) config('services.website_auditor.url'), '/').'/v1/scan', [
                'url' => $scan->url,
            ]);

        if ($response->status() === 400) {
            $scan->update([
                'status' => 'failed',
                'results' => null,
                'error_message' => 'Use a public website URL of at most 2,048 bytes.',
            ]);

            return;
        }

        $response->throw();
        $stream = $response->toPsrResponse()->getBody();
        $results = null;
        while (! $stream->eof()) {
            $line = Utils::readLine($stream, 131072);
            if ($line === '') {
                break;
            }
            $event = json_decode($line, true, 32, JSON_THROW_ON_ERROR);
            if (isset($event['failure'])) {
                $scan->update([
                    'status' => 'failed',
                    'results' => null,
                    'error_message' => $event['failure'] === 400
                        ? 'Use a public HTTP or HTTPS website on the standard port.'
                        : 'The website could not be reached safely within the time limit.',
                ]);

                return;
            }
            if (isset($event['report'])) {
                $results = $event['report'];
                break;
            }
            if (($event['stage'] ?? '') === 'redirect') {
                $scan->update(['results' => ['stage' => 'redirect', 'hops' => (int) $event['hops']]]);
            } elseif (($event['stage'] ?? '') === 'html'
                && $this->publicTarget($event['requested_url']) === $this->publicTarget($scan->url)) {
                $this->validateChecks($event['checks'] ?? null);
                $scan->update(['results' => ['stage' => 'html', 'checks' => $event['checks']]]);
            }
        }
        if (! is_array($results)
            || ! is_string($results['requested_url'] ?? null)
            || ! is_string($results['final_url'] ?? null)
            || ! is_numeric($results['checked_at_unix'] ?? null)
            || ! is_numeric($results['duration_ms'] ?? null)
            || ! is_array($results['checks'] ?? null)
            || count($results['checks']) === 0
            || count($results['checks']) > 30) {
            throw new UnexpectedValueException('The website auditor returned an invalid scan report.');
        }
        if ($this->publicTarget((string) $results['requested_url']) !== $this->publicTarget($scan->url)) {
            throw new UnexpectedValueException('The website auditor returned a report for a different target.');
        }

        $this->validateChecks($results['checks']);

        $scan->update([
            'status' => 'completed',
            'results' => $results,
        ]);
    }

    private function validateChecks(mixed $checks): void
    {
        if (! is_array($checks) || ! array_is_list($checks) || count($checks) < 1 || count($checks) > 30) {
            throw new UnexpectedValueException('Invalid scan checks.');
        }

        foreach ($checks as $result) {
            if (! is_array($result)
                || ! is_string($result['key'] ?? null)
                || ! is_string($result['label'] ?? null)
                || ! in_array($result['status'] ?? null, ['pass', 'fail', 'warning', 'manual'], true)
                || ! is_string($result['details'] ?? null)
                || ! (is_string($result['evidence'] ?? null) || ($result['evidence'] ?? null) === null)
                || ! (is_string($result['guide_url'] ?? null) || ($result['guide_url'] ?? null) === null)) {
                throw new UnexpectedValueException('The website auditor returned an invalid scan check.');
            }
        }
    }

    public function failed(?Throwable $exception): void
    {
        WebsiteScan::query()->whereKey($this->scanId)->update([
            'status' => 'failed',
            'results' => null,
            'error_message' => 'The automated website checks could not finish. Try again later.',
        ]);
    }

    private function publicTarget(string $url): ?string
    {
        $parts = parse_url($url);
        if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        return strtolower($parts['scheme']).'://'.strtolower($parts['host'])
            .(isset($parts['port']) && (int) $parts['port'] !== (($parts['scheme'] ?? '') === 'https' ? 443 : 80) ? ':'.$parts['port'] : '')
            .($parts['path'] ?? '/');
    }
}
