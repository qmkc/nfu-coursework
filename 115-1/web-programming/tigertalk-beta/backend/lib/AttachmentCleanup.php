<?php

// 上傳後沒被送出訊息的孤兒附件（選了檔案後反悔、或上傳完就關頁面）要清掉，
// DB 列跟實體檔案都要處理。沒有排程工具可用，跟 RateLimiter 一樣靠機率觸發，
// 不是每次上傳都真的掃一次。
function cleanup_orphaned_attachments(int $graceHours = 24): void
{
    $cutoff = gmdate('Y-m-d H:i:s', time() - $graceHours * 3600);

    // QueryBuilder 的 where() 只會把值綁成參數，沒法正確表示 IS NULL，改用原生 SQL。
    $stmt = Database::pdo()->prepare(
        'SELECT id, storage_path FROM attachments WHERE message_id IS NULL AND created_at < :cutoff LIMIT 200',
    );
    $stmt->execute(['cutoff' => $cutoff]);
    $orphans = $stmt->fetchAll();

    if ($orphans === []) {
        return;
    }

    foreach ($orphans as $orphan) {
        $fullPath = __DIR__ . '/../' . $orphan['storage_path'];
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
        if (is_file($fullPath . '.b64')) {
            @unlink($fullPath . '.b64');
        }
    }

    $ids = array_column($orphans, 'id');
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    Database::pdo()->prepare("DELETE FROM attachments WHERE id IN ($placeholders)")->execute($ids);
}
