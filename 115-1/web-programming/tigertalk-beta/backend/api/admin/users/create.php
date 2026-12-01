<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

// 管理員建帳號不受 app.allowRegistration 限制——那個開關管的是自助註冊，
// 這裡本來就是「自助註冊關掉之後，換個方式開帳號」的那條路。
$adminId = require_admin();

$body = read_json_body();
$email = trim((string) ($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');
$displayName = trim((string) ($body['displayName'] ?? ''));
$isAdmin = (bool) ($body['isAdmin'] ?? false);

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
    'is_admin' => $isAdmin ? 1 : 0,
]);

AuditLog::record(
    $adminId,
    'user.create',
    $userId,
    $email,
    ['displayName' => $displayName, 'isAdmin' => $isAdmin],
);

$user = Db::table('users')->where('id', '=', $userId)->first();

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
        'isAdmin' => (bool) $user['is_admin'],
        'createdAt' => to_iso8601_utc($user['created_at']),
    ],
], 201);
