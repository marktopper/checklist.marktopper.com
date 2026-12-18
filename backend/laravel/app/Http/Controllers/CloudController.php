<?php

namespace App\Http\Controllers;

use App\Cloud\CloudFailure;
use App\Cloud\CloudStore;
use App\Cloud\OAuth;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Symfony\Component\HttpFoundation\Cookie;
use Throwable;

final class CloudController extends Controller
{
    private function cookie(string $key, ?array $value): Cookie
    {
        return Cookie::create($key, $value === null ? null : json_encode($value, JSON_THROW_ON_ERROR),
            $value['expires'] ?? 1, '/api/cloud', null, str_starts_with(config('app.url'), 'https://'), true, false, 'lax');
    }

    private function read(Request $request, string $key): ?array
    {
        $value = json_decode((string) $request->cookie($key), true);

        return is_array($value) && ($value['expires'] ?? 0) > time() ? $value : null;
    }

    public function callback(Request $request, string $provider): RedirectResponse
    {
        $flow = $this->read($request, 'cloud_flow');
        $back = fn (string $result) => redirect()->away(rtrim(config('app.url'), '/').'/#'.$result)
            ->withHeaders(['Cache-Control' => 'no-store', 'Referrer-Policy' => 'no-referrer'])
            ->withCookie($this->cookie('cloud_flow', null));
        if (! OAuth::enabled($provider) || ! $flow || $provider !== $flow['provider'] ||
            ! is_string($request->query('state')) || ! hash_equals($flow['state'], $request->query('state')) ||
            ! is_string($request->query('code')) || ! $request->query('code')) {
            return $back('login-failed');
        }

        try {
            $session = OAuth::exchange($provider, $request->query('code'), $flow['verifier']);

            return $back('connected')->withCookie($this->cookie('cloud_auth', $session));
        } catch (Throwable) {
            // Provider exceptions can contain credentials. Never forward or log them.
            return $back('login-failed');
        }
    }

    public function handle(Request $request, string $action): JsonResponse
    {
        $reply = fn (array $body, int $status = 200) => response()->json($body, $status, [
            'Cache-Control' => 'private, no-store', 'Vary' => 'Cookie',
        ]);
        if ($request->header('Origin') !== rtrim(config('app.url'), '/') ||
            $request->header('X-Checklist') !== 'sync' || ! $request->isJson()) {
            return $reply(['message' => 'Open the configured checklist address to sync.'], 403);
        }

        $session = $this->read($request, 'cloud_auth');
        if ($action === 'session') {
            return $reply([
                'google' => OAuth::enabled('google'),
                'github' => OAuth::enabled('github'),
                'slug' => config('cloud.github.slug'),
                'user' => $session ? Arr::only($session, ['provider', 'account', 'name', 'expires']) : null,
            ]);
        }
        if ($action === 'logout') {
            if ($session && $request->input('account') !== $session['account']) {
                // A stale tab can leave its workspace without ending the active session.
                return $reply(['changed' => true]);
            }

            return $reply(['ok' => true])->withCookie($this->cookie('cloud_auth', null))
                ->withCookie($this->cookie('cloud_flow', null));
        }
        if ($action === 'login') {
            $provider = $request->input('provider');
            if (! is_string($provider) || ! OAuth::enabled($provider)) {
                return $reply(['message' => 'This sign-in provider is not configured.'], 503);
            }
            [$url, $flow] = OAuth::begin($provider);

            return $reply(['url' => $url])->withCookie($this->cookie('cloud_flow', $flow + ['expires' => time() + 600]));
        }
        if (! $session || ! OAuth::enabled($session['provider']) || $request->input('account') !== $session['account']) {
            return $reply(['message' => 'Account changed or session expired. Sign in again.'], 401);
        }

        $content = $request->input('content');
        $revision = $request->input('revision');
        if ($action === 'save') {
            if (! is_string($content) || strlen($content) > CloudStore::MAX_BYTES) {
                return $reply(['message' => 'Workspace exceeds 900 KB. Your changes remain local.'], 413);
            }
            $data = json_decode($content, true);
            if (($data['version'] ?? null) !== 1 || ! is_array($data['projects'] ?? null)
                || ! array_is_list($data['projects']) || ! $data['projects']
                || ! $request->exists('revision') || ($revision !== null && ! is_string($revision))) {
                return $reply(['message' => 'Invalid workspace.'], 422);
            }
            foreach ($data['projects'] as $project) {
                if (! is_array($project['data'] ?? null) || isset($project['data']['websiteScan'])) {
                    return $reply(['message' => 'Invalid project or active scan data.'], 422);
                }
            }
        }
        try {
            $store = new CloudStore($session);

            if ($action === 'create-repository') {
                return $reply(['created' => $store->createRepository()]);
            }

            return $reply($action === 'save' ? $store->sync($content, $revision) : $store->sync(null, null));
        } catch (CloudFailure $e) {
            return $reply(['message' => $e->getMessage()], $e->getCode());
        } catch (Throwable) {
            return $reply(['message' => 'Could not reach cloud storage. Try again later.'], 503);
        }
    }
}
