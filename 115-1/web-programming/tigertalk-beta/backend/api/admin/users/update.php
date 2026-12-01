<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

$adminId = require_admin();
$body = read_json_body();
$id = (string) ($body['id'] ?? '');

if ($id === '') {
    error_response('缺少 id', 422);
}
// 自己的帳號改密碼要走 auth/change-password.php（需要驗證目前密碼），
// 不走這裡——否則等於讓管理員不需要輸入目前密碼就能改掉自己的密碼。
if ($id === $adminId) {
    error_response('不能用這個功能修改自己的帳號，請到「帳號設定」操作', 422);
}

$target = Db::table('users')->where('id', '=', $id)->first();
if ($target === null) {
    error_response('使用者不存在', 404);
}

$updates = [];

if (array_key_exists('displayName', $body)) {
    $displayName = trim((string) $body['displayName']);
    if ($displayName === '') {
        error_response('顯示名稱不可為空', 422);
    }
    $updates['display_name'] = mb_substr($displayName, 0, 100);
}

if (array_key_exists('newPassword', $body) && $body['newPassword'] !== '') {
    $newPassword = (string) $body['newPassword'];
    if (strlen($newPassword) < 8) {
        error_response('新密碼至少需要 8 個字元', 422);
    }
    $updates['password_hash'] = password_hash($newPassword, PASSWORD_DEFAULT);
}

if ($updates === []) {
    error_response('沒有要更新的欄位', 422);
}

Db::table('users')->where('id', '=', $id)->update($updates);

// 只記錄密碼「有沒有被改」，不記內容；顯示名稱改成什麼可以直接記，方便事後對帳。
AuditLog::record(
    $adminId,
    'user.update',
    $id,
    $target['email'],
    [
        ...(array_key_exists('display_name', $updates) ? ['displayName' => $updates['display_name']] : []),
        'passwordChanged' => array_key_exists('password_hash', $updates),
    ],
);

$user = Db::table('users')->where('id', '=', $id)->first();

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
        'isAdmin' => (bool) $user['is_admin'],
        'createdAt' => to_iso8601_utc($user['created_at']),
    ],
]);
