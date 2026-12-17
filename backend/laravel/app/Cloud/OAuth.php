<?php

namespace App\Cloud;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

final class OAuth
{
    public static function enabled(string $provider): bool
    {
        return in_array($provider, ['google', 'github'], true)
            && config("cloud.$provider.id") && config("cloud.$provider.secret")
            && ($provider !== 'github' || config('cloud.github.slug'))
            && (str_starts_with(config('app.url'), 'https://') ||
                in_array(parse_url(config('app.url'), PHP_URL_HOST), ['localhost', '127.0.0.1'], true));
    }

    private static function callback(string $provider): string
    {
        return rtrim(config('app.url'), '/').'/api/cloud/callback/'.$provider;
    }

    public static function begin(string $provider): array
    {
        $state = Str::random(48);
        $verifier = Str::random(64);
        $query = [
            'client_id' => config("cloud.$provider.id"),
            'redirect_uri' => self::callback($provider),
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ];
        if ($provider === 'google') {
            $endpoint = 'https://accounts.google.com/o/oauth2/v2/auth';
            $query += [
                'response_type' => 'code',
                'scope' => 'openid profile https://www.googleapis.com/auth/drive.appdata',
                'prompt' => 'select_account',
            ];
        } else {
            $endpoint = 'https://github.com/login/oauth/authorize';
        }

        return [$endpoint.'?'.http_build_query($query), compact('provider', 'state', 'verifier')];
    }

    public static function exchange(string $provider, string $code, string $verifier): array
    {
        $google = $provider === 'google';
        $endpoint = $google ? 'https://oauth2.googleapis.com/token' : 'https://github.com/login/oauth/access_token';
        $response = Http::acceptJson()->asForm()->withoutRedirecting()->timeout(12)->post($endpoint, [
            'client_id' => config("cloud.$provider.id"),
            'client_secret' => config("cloud.$provider.secret"),
            'redirect_uri' => self::callback($provider),
            'code' => $code,
            'code_verifier' => $verifier,
            ...($google ? ['grant_type' => 'authorization_code'] : []),
        ]);
        $token = $response->json('access_token');
        if (! $response->successful() || ! is_string($token) || $token === '' ||
            ($google && ! in_array('https://www.googleapis.com/auth/drive.appdata', explode(' ', (string) $response->json('scope')), true))) {
            throw new CloudFailure('Authorization failed.', 401);
        }

        $profile = Http::acceptJson()->withToken($token)->withoutRedirecting()->timeout(12)
            ->get($google ? 'https://openidconnect.googleapis.com/v1/userinfo' : 'https://api.github.com/user');
        $id = (string) $profile->json($google ? 'sub' : 'id');
        $login = $google ? '' : (string) $profile->json('login');
        if (! $profile->successful() || $id === '' || (! $google && ! preg_match('/^[a-zA-Z0-9-]+$/D', $login))) {
            throw new CloudFailure('Account unavailable.', 401);
        }

        return [
            'provider' => $provider,
            'account' => hash('sha256', $provider.':'.$id),
            'name' => $google ? mb_substr($profile->json('name') ?: 'Google account', 0, 80) : $login,
            'login' => $login,
            'token' => $token,
            'expires' => time() + min((int) $response->json('expires_in', 3600), 28800) - 30,
        ];
    }
}
