<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$term = trim((string) ($_GET['q'] ?? ''));

if ($term === '') {
    json_response(['conversations' => []]);
}

// QueryBuilder 不支援 JOIN／子查詢，這裡直接寫原生 SQL。
// 使用者輸入的 % 和 _ 是 LIKE 的萬用字元，沒跳脫的話搜尋 "_" 幾乎會比對到全部資料。
$escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term);
$like = '%' . $escaped . '%';
$stmt = Database::pdo()->prepare(
    'SELECT c.id, c.title, c.share_token, c.created_at, c.updated_at,
            (SELECT m.id FROM messages m
             WHERE m.conversation_id = c.id AND m.content LIKE :term3
             ORDER BY m.id DESC LIMIT 1) AS matched_message_id
     FROM conversations c
     WHERE c.user_id = :userId
       AND (c.title LIKE :term1
            OR EXISTS (SELECT 1 FROM messages m2 WHERE m2.conversation_id = c.id AND m2.content LIKE :term2))
     ORDER BY c.updated_at DESC',
);
$stmt->execute(['userId' => $userId, 'term1' => $like, 'term2' => $like, 'term3' => $like]);

$conversations = array_map(static fn(array $c) => [
    'id' => (string) $c['id'],
    'title' => $c['title'],
    'shareToken' => $c['share_token'] !== null ? (string) $c['share_token'] : null,
    'createdAt' => to_iso8601_utc($c['created_at']),
    'updatedAt' => to_iso8601_utc($c['updated_at']),
    'matchedMessageId' => $c['matched_message_id'] !== null ? (string) $c['matched_message_id'] : null,
], $stmt->fetchAll());

json_response(['conversations' => $conversations]);
