<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$body = read_json_body();
$currentPassword = (string) ($body['currentPassword'] ?? '');
$newPassword = (string) ($body['newPassword'] ?? '');

if ($currentPassword === '' || $newPassword === '') {
    error_response('缺少必要參數', 422);
}
if (strlen($newPassword) < 8) {
    error_response('新密碼至少需要 8 個字元', 422);
}

$user = Db::table('users')->where('id', '=', $userId)->first();
if ($user === null || !password_verify($currentPassword, $user['password_hash'])) {
    error_response('目前密碼不正確', 401);
}

Db::table('users')
    ->where('id', '=', $userId)
    ->update(['password_hash' => password_hash($newPassword, PASSWORD_DEFAULT)]);

// 密碼改掉後換一個新的 session id，防止舊 session（例如被偷看到的分享螢幕）繼續有效。
session_regenerate_id(true);

json_response(['ok' => true]);
