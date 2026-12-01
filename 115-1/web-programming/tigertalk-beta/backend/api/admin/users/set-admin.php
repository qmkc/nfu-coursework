<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

$adminId = require_admin();
$body = read_json_body();
$id = (string) ($body['id'] ?? '');
$isAdmin = (bool) ($body['isAdmin'] ?? false);

if ($id === '') {
    error_response('缺少 id', 422);
}
// 不能動自己的管理員狀態，避免不小心把自己降級、卻又沒有其他管理員能救回來。
if ($id === $adminId) {
    error_response('不能變更自己的管理員狀態', 422);
}

$target = Db::table('users')->where('id', '=', $id)->first();
if ($target === null) {
    error_response('使用者不存在', 404);
}

// 要降級的是目前最後一個管理員的話擋下來，否則系統會變成沒有人能再管理使用者。
if ((bool) $target['is_admin'] && !$isAdmin) {
    $admins = Db::table('users')->where('is_admin', '=', 1)->get();
    if (count($admins) <= 1) {
        error_response('系統裡至少要保留一位管理員', 422);
    }
}

Db::table('users')
    ->where('id', '=', $id)
    ->update(['is_admin' => $isAdmin ? 1 : 0]);

AuditLog::record(
    $adminId,
    'user.set_admin',
    $id,
    $target['email'],
    ['from' => (bool) $target['is_admin'], 'to' => $isAdmin],
);

json_response(['ok' => true]);
