<?php

namespace App;

use App\Models\WebsiteScan;
use Illuminate\Support\Facades\File;
use RuntimeException;

final class ScoreRecord
{
    public static function path(string $id): string
    {
        return storage_path('app/public-scores/'.$id.'.json');
    }

    public static function save(string $id, array $record): void
    {
        $path = self::path($id);
        File::replace($path, json_encode($record, JSON_THROW_ON_ERROR), 0600);
        if (File::json($path) !== $record) {
            throw new RuntimeException('Could not save score.');
        }
    }

    public static function measure(WebsiteScan $scan, string $id, bool $shareFindings = false): ?array
    {
        $r = $scan->results;
        if ($scan->status !== 'completed' || ($r['version'] ?? null) !== 2 || ! empty($r['partial'])
            || ($r['requests'] ?? null) !== ['robots', 'page']
            || ($r['requested_url'] ?? null) !== $scan->url || ($r['final_url'] ?? null) !== $scan->url
            || ! is_int($r['checked_at_unix'] ?? null)
            || $r['checked_at_unix'] > now()->timestamp + 60 || $r['checked_at_unix'] <= now()->timestamp - 3600) {
            return null;
        }
        $passed = $issues = $na = $info = 0;
        $findings = [];
        $authorized = false;
        foreach ($r['checks'] as $check) {
            if ($check['key'] === 'source' && $check['status'] === 'unavailable') {
                return null;
            }
            if ($check['key'] === 'daily_rescan' && ($check['evidence'] ?? null) === $id) {
                $authorized = true;
            }
            if ($check['key'] === 'daily_rescan') {
                $info++;

                continue;
            }
            if ($shareFindings) {
                // Only scanner-generated labels and states. No evidence, text from the page or project metadata.
                $findings[] = ['label' => $check['label'] ?? $check['key'], 'status' => $check['status']];
            }
            if ($check['status'] === 'not_applicable') {
                $na++;
            } elseif ($check['status'] === 'pass') {
                $passed++;
            } elseif (in_array($check['status'], ['warning', 'fail', 'needs_attention'], true)) {
                $issues++;
            }
        }
        $total = $passed + $issues;
        if ($total === 0) {
            return null;
        }

        return ['url' => $scan->url, 'time' => $r['checked_at_unix'], 'passed' => $passed,
            'total' => $total, 'na' => $na, 'info' => $info, 'excluded' => count($r['checks']) - $total, 'authorized' => $authorized] + ($shareFindings ? ['findings' => $findings] : []);
    }
}
