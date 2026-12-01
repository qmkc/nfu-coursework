<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$body = read_json_body();
$displayName = trim((string) ($body['displayName'] ?? ''));

if ($displayName === '') {
    error_response('顯示名稱不可為空', 422);
}

$displayName = mb_substr($displayName, 0, 100);

Db::table('users')
    ->where('id', '=', $userId)
    ->update(['display_name' => $displayName]);

$user = Db::table('users')->where('id', '=', $userId)->first();

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
        'isAdmin' => (bool) $user['is_admin'],
    ],
]);
