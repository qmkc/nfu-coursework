<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();

// 同樣的理由見 admin/users/delete.php：非 DELETE 方法一律拒絕，擋掉 CSRF。
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    error_response('Method Not Allowed', 405);
}

$id = (string) ($_GET['id'] ?? '');

if ($id === '') {
    error_response('缺少 id', 422);
}

// cascade 只會刪 DB 列，實體檔案要自己清；必須在刪除前先查出路徑，
// 刪完就查不到對應的 conversation 了。
$stmt = Database::pdo()->prepare(
    'SELECT a.storage_path FROM attachments a
     INNER JOIN messages m ON m.id = a.message_id
     WHERE m.conversation_id = :conversationId',
);
$stmt->execute(['conversationId' => $id]);
$storagePaths = array_column($stmt->fetchAll(), 'storage_path');

$deleted = Db::table('conversations')
    ->where('id', '=', $id)
    ->where('user_id', '=', $userId)
    ->delete();

if ($deleted === 0) {
    error_response('對話不存在', 404);
}

foreach ($storagePaths as $storagePath) {
    $fullPath = __DIR__ . '/../../' . $storagePath;
    if (is_file($fullPath)) {
        @unlink($fullPath);
    }
    // 連同 uploads/create.php 存的 .b64 快取檔一起清掉。
    if (is_file($fullPath . '.b64')) {
        @unlink($fullPath . '.b64');
    }
}

json_response(['ok' => true]);
