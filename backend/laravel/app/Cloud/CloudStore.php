<?php

namespace App\Cloud;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

final class CloudStore
{
    private const DRIVE = 'https://www.googleapis.com/drive/v3/files';

    private const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

    private const FILE = 'checklist-v1.json';

    public const MAX_BYTES = 900000;

    public function __construct(private readonly array $session) {}

    private function client(): PendingRequest
    {
        return Http::acceptJson()->withToken($this->session['token'])
            ->withoutRedirecting()->connectTimeout(5)->timeout(15);
    }

    private function check(Response $response): Response
    {
        if (! $response->successful()) {
            throw match ($response->status()) {
                401 => new CloudFailure('Sign in again to sync.', 401),
                409, 412, 422 => new CloudFailure('Cloud data changed. Sync again to merge.', 409),
                403, 404 => new CloudFailure('Check the app’s storage permissions and try again.', 403),
                default => new CloudFailure('Storage provider unavailable. Try again later.', 503),
            };
        }

        return $response;
    }

    private const REPOSITORY = 'release-checklist-data';

    public function createRepository(): bool
    {
        if ($this->session['provider'] !== 'github') {
            throw new CloudFailure('Sign in with GitHub to create a repository.', 403);
        }
        if ($this->repository(false) !== null) {
            return false;
        }
        $response = $this->client()->post('https://api.github.com/user/repos', [
            'name' => self::REPOSITORY,
            'private' => true,
            'auto_init' => true,
        ]);
        if (in_array($response->status(), [403, 404, 422], true)) {
            throw new CloudFailure('Approve the GitHub App permissions. If the repository already exists, grant access to it and sync again.', 403);
        }
        $this->check($response);
        if ($this->repository(false) === null) {
            throw new CloudFailure('Repository created. Grant the GitHub App access to release-checklist-data, then sync again.', 403);
        }

        return true;
    }

    // Only the signed-in user's dedicated private repository is eligible.
    private function repository(bool $required = true): ?string
    {
        $login = $this->session['login'];
        $repo = "https://api.github.com/repos/$login/".self::REPOSITORY;
        $meta = $this->client()->get($repo);
        // A renamed repository redirects. Never follow it or write to the new name.
        if (in_array($meta->status(), [301, 404], true)) {
            if (! $required) {
                return null;
            }
            throw new CloudFailure('Connect a private repository to enable GitHub sync.', 424);
        }
        $this->check($meta);
        if ($meta->json('private') !== true || $meta->json('owner.login') !== $login ||
            $meta->json('archived') || $meta->json('fork')) {
            throw new CloudFailure('The name release-checklist-data is already in use. Rename the conflicting repository on GitHub or connect a private, active, non-fork repository with that name, then sync again.', 409);
        }

        return $repo;
    }

    private function github(): array
    {
        $url = $this->repository().'/contents/'.self::FILE;
        $file = $this->client()->get($url);
        if ($file->status() === 404) {
            return [null, $url, null];
        }
        $this->check($file);
        if ($file->json('type') !== 'file' || $file->json('encoding') !== 'base64' ||
            ! is_string($file->json('sha')) || ! is_string($file->json('content'))) {
            throw new CloudFailure('Unsupported GitHub file. Check its size and format.', 422);
        }

        return [base64_decode($file->json('content'), true), $url, $file->json('sha')];
    }

    private function google(): array
    {
        $listing = $this->check($this->client()->get(self::DRIVE, [
            'spaces' => 'appDataFolder',
            'q' => "name = '".self::FILE."' and trashed = false",
            'fields' => 'nextPageToken,files(id,size)',
            'pageSize' => 2,
        ]));
        $files = $listing->json('files');
        if (! is_array($files) || $listing->json('nextPageToken') || count($files) > 1) {
            throw new CloudFailure('Ambiguous Drive workspace. Sync paused to protect your files.', 422);
        }
        if (! $files) {
            return [null, null, null];
        }
        if (($files[0]['size'] ?? PHP_INT_MAX) > self::MAX_BYTES) {
            throw new CloudFailure('Drive workspace exceeds the sync limit.', 413);
        }
        $id = rawurlencode($files[0]['id']);
        $file = $this->check($this->client()->get(self::DRIVE.'/'.$id, ['alt' => 'media']));

        return [$file->body(), $id, null];
    }

    private function saveGoogle(?string $id, string $content): void
    {
        if ($id !== null) {
            $response = $this->client()->withBody($content, 'application/json')
                ->patch(self::UPLOAD.'/'.$id.'?uploadType=media');
        } else {
            $boundary = Str::random(36);
            $metadata = json_encode(['name' => self::FILE, 'parents' => ['appDataFolder']]);
            $part = "--$boundary\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n";
            $body = $part.$metadata."\r\n".$part.$content."\r\n--$boundary--\r\n";
            $response = $this->client()->withBody($body, "multipart/related; boundary=$boundary")
                ->post(self::UPLOAD.'?uploadType=multipart');
        }
        $this->check($response);
    }

    public function sync(?string $content, ?string $expected): array
    {
        // Single replica: serialize read-compare-write without persisting user data.
        $bucket = hexdec(substr($this->session['account'], 0, 2));
        $lock = fopen(storage_path("framework/cloud-$bucket.lock"), 'c');
        if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) {
            throw new CloudFailure('Sync is busy. Please retry.', 409);
        }
        try {
            $github = $this->session['provider'] === 'github';
            [$current, $target, $sha] = $github ? $this->github() : $this->google();
            if ($current !== null && (! is_string($current) || strlen($current) > self::MAX_BYTES || $current === '')) {
                throw new CloudFailure('Unsupported cloud file. Sync paused.', 422);
            }
            $revision = $current === null ? null : hash('sha256', $current);
            if ($content === null) {
                return ['revision' => $revision, 'content' => $current];
            }
            if ($expected !== $revision) {
                throw new CloudFailure('Another device saved changes. Sync again to merge.', 409);
            }
            if ($github) {
                $this->check($this->client()->put($target, [
                    'message' => 'Sync release checklists',
                    'content' => base64_encode($content),
                    ...($sha ? ['sha' => $sha] : []),
                ]));
            } else {
                $this->saveGoogle($target, $content);
            }

            return ['revision' => hash('sha256', $content)];
        } finally {
            fclose($lock);
        }
    }
}
