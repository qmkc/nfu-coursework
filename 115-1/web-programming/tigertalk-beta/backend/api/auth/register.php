<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$body = read_json_body();
$email = trim((string) ($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');
$displayName = trim((string) ($body['displayName'] ?? ''));

if ($email === '' || $password === '' || $displayName === '') {
    error_response('缺少必要參數', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    error_response('電子郵件格式不正確', 422);
}
if (strlen($password) < 8) {
    error_response('密碼至少需要 8 個字元', 422);
}

$existing = Db::table('users')->where('email', '=', $email)->first();
if ($existing !== null) {
    error_response('此電子郵件已被註冊', 409);
}

$displayName = mb_substr($displayName, 0, 100);
$userId = Db::table('users')->insert([
    'email' => $email,
    'password_hash' => password_hash($password, PASSWORD_DEFAULT),
    'display_name' => $displayName,
]);

$_SESSION['user_id'] = $userId;
session_regenerate_id(true);

json_response([
    'user' => [
        'id' => $userId,
        'email' => $email,
        'displayName' => $displayName,
    ],
], 201);
