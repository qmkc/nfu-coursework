<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();

$user = Db::table('users')->where('id', '=', $userId)->first();
if ($user === null) {
    error_response('使用者不存在', 404);
}

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
        'isAdmin' => (bool) $user['is_admin'],
    ],
]);
