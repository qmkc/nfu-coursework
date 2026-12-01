<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$body = read_json_body();
$email = trim((string) ($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');

if ($email === '' || $password === '') {
    error_response('缺少必要參數', 422);
}

$user = Db::table('users')->where('email', '=', $email)->first();
if ($user === null || !password_verify($password, $user['password_hash'])) {
    error_response('電子郵件或密碼錯誤', 401);
}

$_SESSION['user_id'] = (string) $user['id'];
session_regenerate_id(true);

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
    ],
]);
