<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

$adminId = require_admin();

// 一定要是 DELETE 方法：瀏覽器無法透過 <img>/<a>/一般表單發出 DELETE，跨站 fetch
// 也會先被 CORS preflight 擋下來，避免被誘導讓已登入的管理員瀏覽器「順手」刪掉別人的帳號。
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    error_response('Method Not Allowed', 405);
}

$id = (string) ($_GET['id'] ?? '');

if ($id === '') {
    error_response('缺少 id', 422);
}
if ($id === $adminId) {
    error_response('不能刪除自己的帳號', 422);
}

$target = Db::table('users')->where('id', '=', $id)->first();
if ($target === null) {
    error_response('使用者不存在', 404);
}

if ((bool) $target['is_admin']) {
    $admins = Db::table('users')->where('is_admin', '=', 1)->get();
    if (count($admins) <= 1) {
        error_response('系統裡至少要保留一位管理員', 422);
    }
}

// 要在真的刪除之前查，刪完就查不到這個使用者名下的附件了（見下方清理實體檔案）。
$attachmentPaths = array_column(
    Db::table('attachments')->where('user_id', '=', $id)->get(),
    'storage_path',
);

// 先寫稽核紀錄再刪除：target_user_id 要在使用者還存在時寫入才過得了 FK 檢查；
// 刪除後這欄會被 ON DELETE SET NULL 清成 NULL，但 target_email／details 快照還留著。
AuditLog::record(
    $adminId,
    'user.delete',
    $id,
    $target['email'],
    ['displayName' => $target['display_name'], 'wasAdmin' => (bool) $target['is_admin']],
);

// users 刪除會透過 FK CASCADE 連帶刪掉這個人的對話／訊息／附件（資料庫裡的部分），
// 但實體檔案要自己清，不然 backend/uploads/ 底下會留著再也用不到的圖片。
Db::table('users')->where('id', '=', $id)->delete();

foreach ($attachmentPaths as $storagePath) {
    $fullPath = __DIR__ . '/../../../' . $storagePath;
    if (is_file($fullPath)) {
        @unlink($fullPath);
    }
    if (is_file($fullPath . '.b64')) {
        @unlink($fullPath . '.b64');
    }
}

json_response(['ok' => true]);
