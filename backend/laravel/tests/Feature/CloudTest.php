<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

final class CloudTest extends TestCase
{
    private const ORIGIN = 'https://checklist.example';

    private const DOCUMENT = '{"version":1,"projects":[{"id":"a","data":{"fields":{"product":"Café"}}}]}';

    private const REPO = 'https://api.github.com/repos/octo/release-checklist-data';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'app.url' => self::ORIGIN,
            'cloud.google' => ['id' => 'example', 'secret' => 'example'],
            'cloud.github' => ['id' => 'example', 'secret' => 'example', 'slug' => 'checklist-test'],
        ]);
        Http::preventStrayRequests();
        DB::listen(fn () => $this->fail('Account sync must not query the database.'));
        $this->withCredentials()->withHeaders(['Origin' => self::ORIGIN, 'X-Checklist' => 'sync']);
    }

    private function callCloud(string $action, array $data = []): TestResponse
    {
        return $this->postJson('/api/cloud/'.$action, $data);
    }

    private function connect(string $provider, array $fake): string
    {
        Http::fake([
            'https://github.com/login/oauth/access_token' => Http::response(['access_token' => 'example-token']),
            'https://api.github.com/user' => Http::response(['id' => 42, 'login' => 'octo']),
            'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'example-token', 'scope' => 'openid profile https://www.googleapis.com/auth/drive.appdata']),
            'https://openidconnect.googleapis.com/v1/userinfo' => Http::response(['sub' => '123', 'name' => 'Jane']),
            ...$fake,
        ]);
        $begin = $this->callCloud('login', compact('provider'))->assertOk();
        parse_str(parse_url($begin->json('url'), PHP_URL_QUERY), $params);
        $this->assertSame('S256', $params['code_challenge_method']);
        $this->assertSame(self::ORIGIN.'/api/cloud/callback/'.$provider, $params['redirect_uri']);
        $this->withUnencryptedCookie('cloud_flow', $begin->getCookie('cloud_flow', false)->getValue());
        $callback = $this->get('/api/cloud/callback/'.$provider.'?code=test&state='.$params['state'])
            ->assertRedirect(self::ORIGIN.'/#connected');
        $cookie = $callback->getCookie('cloud_auth', false);
        $this->assertTrue($cookie->isHttpOnly() && $cookie->isSecure());
        $this->assertStringNotContainsString('example-token', $cookie->getValue());
        $this->withUnencryptedCookie('cloud_auth', $cookie->getValue());
        $session = $this->callCloud('session')->assertOk()->assertJsonPath('user.provider', $provider);
        $this->assertStringNotContainsString('example-token', $session->getContent());

        return $session->json('user.account');
    }

    public function test_rejects_another_origin_and_invalid_oauth_state(): void
    {
        $this->withHeader('Origin', 'https://other.example');
        $this->callCloud('login', ['provider' => 'github'])->assertForbidden();
        $this->get('/api/cloud/callback/github?code=bad&state=bad')->assertRedirect(self::ORIGIN.'/#login-failed');
        Http::assertNothingSent();
    }

    public function test_google_creates_an_app_data_file_and_logs_out(): void
    {
        $account = $this->connect('google', [
            'https://www.googleapis.com/drive/v3/files?*' => Http::response(['files' => []]),
            'https://www.googleapis.com/upload/drive/v3/files?*' => Http::response(['id' => 'file']),
        ]);
        $this->callCloud('save', ['account' => $account, 'revision' => null, 'content' => self::DOCUMENT])->assertOk()
            ->assertJsonPath('revision', hash('sha256', self::DOCUMENT));
        Http::assertSent(fn (Request $r) => str_contains($r->url(), 'uploadType=multipart') &&
            str_contains($r->body(), '"parents":["appDataFolder"]') && str_contains($r->body(), self::DOCUMENT));
        $this->callCloud('logout', ['account' => 'different-account'])->assertOk()
            ->assertJsonPath('changed', true)->assertCookieMissing('cloud_auth')->assertCookieMissing('cloud_flow');
        $this->callCloud('logout', compact('account'))->assertCookieExpired('cloud_auth');
    }

    public function test_google_updates_the_existing_file_with_revision_check(): void
    {
        $account = $this->connect('google', [
            'https://www.googleapis.com/drive/v3/files?*' => Http::response(['files' => [['id' => 'file', 'size' => '200']]]),
            'https://www.googleapis.com/drive/v3/files/file?*' => Http::response(self::DOCUMENT),
            'https://www.googleapis.com/upload/drive/v3/files/file?*' => Http::response(['id' => 'file']),
        ]);
        $revision = $this->callCloud('load', compact('account'))->assertOk()->assertJsonPath('content', self::DOCUMENT)->json('revision');
        $this->callCloud('save', ['account' => $account, 'revision' => 'stale', 'content' => self::DOCUMENT])->assertConflict();
        $this->callCloud('save', ['account' => $account, 'revision' => $revision, 'content' => self::DOCUMENT])->assertOk();
        Http::assertSent(fn (Request $r) => $r->method() === 'PATCH' && $r->body() === self::DOCUMENT);
    }

    public function test_github_requires_a_private_repository_and_matching_session(): void
    {
        $account = $this->connect('github', [self::REPO => Http::response(['private' => false])]);
        $this->callCloud('load', ['account' => 'wrong'])->assertUnauthorized();
        $this->callCloud('load', compact('account'))->assertStatus(409);
        $this->callCloud('create-repository', compact('account'))->assertStatus(409);
        Http::assertNotSent(fn (Request $r) => str_contains($r->url(), '/contents/'));
    }

    public function test_repository_creation_is_explicit_private_and_repeatable(): void
    {
        $repo = ['private' => true, 'owner' => ['login' => 'octo']];
        $account = $this->connect('github', [
            self::REPO => Http::sequence()->push([], 301)->push([], 301)->push($repo)->push($repo),
            'https://api.github.com/user/repos' => Http::sequence()->push($repo, 201),
        ]);
        $this->callCloud('load', compact('account'))->assertStatus(424);
        Http::assertNotSent(fn (Request $r) => $r->url() === 'https://api.github.com/user/repos');
        $this->callCloud('create-repository', ['account' => 'other'])->assertUnauthorized();
        $this->callCloud('create-repository', compact('account') + ['name' => 'other', 'private' => false])
            ->assertOk()->assertJsonPath('created', true);
        Http::assertSent(fn (Request $r) => $r->method() === 'POST' && $r->url() === 'https://api.github.com/user/repos'
            && $r->data() === ['name' => 'release-checklist-data', 'private' => true, 'auto_init' => true]);
        $this->callCloud('create-repository', compact('account'))->assertOk()->assertJsonPath('created', false);
    }

    public function test_new_repository_needing_installation_prompts_for_access(): void
    {
        $account = $this->connect('github', [
            self::REPO => Http::sequence()->push([], 404)->push([], 404),
            'https://api.github.com/user/repos' => Http::response([], 201),
        ]);
        $this->callCloud('create-repository', compact('account'))->assertForbidden()
            ->assertJsonFragment(['message' => 'Repository created. Grant the GitHub App access to release-checklist-data, then sync again.']);
    }

    public function test_repository_creation_requires_github(): void
    {
        $account = $this->connect('google', []);
        $this->callCloud('create-repository', compact('account'))->assertForbidden();
    }

    public function test_hidden_repository_and_missing_permission_offer_setup_without_writing_contents(): void
    {
        $account = $this->connect('github', [
            self::REPO => Http::response([], 404),
            'https://api.github.com/user/repos' => Http::sequence()->push([], 422)->push([], 403),
        ]);
        $this->callCloud('create-repository', compact('account'))->assertForbidden();
        $this->callCloud('create-repository', compact('account'))->assertForbidden();
        Http::assertNotSent(fn (Request $r) => $r->method() === 'PUT');
    }

    public function test_github_updates_by_sha_and_rejects_scan_tokens(): void
    {
        $account = $this->connect('github', [
            self::REPO => Http::response(['private' => true, 'owner' => ['login' => 'octo']]),
            self::REPO.'/contents/checklist-v1.json' => Http::sequence()
                ->push(['type' => 'file', 'encoding' => 'base64', 'sha' => 'blob', 'content' => base64_encode(self::DOCUMENT)])
                ->push([], 200),
        ]);
        $revision = hash('sha256', self::DOCUMENT);
        $this->callCloud('save', compact('account', 'revision') + ['content' => str_replace('"fields"', '"websiteScan":{"token":"test"},"fields"', self::DOCUMENT)])->assertUnprocessable();
        $this->callCloud('save', compact('account', 'revision') + ['content' => self::DOCUMENT])->assertOk();
        Http::assertSent(fn (Request $r) => $r->method() === 'PUT' && $r['sha'] === 'blob' && base64_decode($r['content']) === self::DOCUMENT);
    }
}
