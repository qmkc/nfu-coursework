<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/MessageTree.php';

$userId = require_login();
$conversationId = (string) ($_GET['conversationId'] ?? '');

if ($conversationId === '') {
    error_response('缺少 conversationId', 422);
}

$conversation = Db::table('conversations')
    ->where('id', '=', $conversationId)
    ->where('user_id', '=', $userId)
    ->first();

if ($conversation === null) {
    error_response('對話不存在', 404);
}

$rows = Db::table('messages')
    ->where('conversation_id', '=', $conversationId)
    ->get();

$activeLeafId = $conversation['active_leaf_id'] !== null ? (string) $conversation['active_leaf_id'] : null;
$path = build_message_path(index_messages_by_id($rows), $activeLeafId);
$childrenByParent = group_children_by_parent($rows);

// 分頁只切 $path 這個視窗；兄弟分支資訊仍用完整 $rows 算，
// 因為視窗邊界上的訊息，兄弟節點可能落在視窗外。
$limit = isset($_GET['limit']) ? max(1, min(200, (int) $_GET['limit'])) : 30;
$beforeId = isset($_GET['beforeId']) && $_GET['beforeId'] !== '' ? (string) $_GET['beforeId'] : null;

$endIndex = count($path);
if ($beforeId !== null) {
    foreach ($path as $i => $m) {
        if ((string) $m['id'] === $beforeId) {
            $endIndex = $i;
            break;
        }
    }
}
$startIndex = max(0, $endIndex - $limit);
$window = array_slice($path, $startIndex, $endIndex - $startIndex);
$hasMore = $startIndex > 0;

$messages = array_map(static function (array $m) use ($childrenByParent): array {
    $attachments = Db::table('attachments')
        ->where('message_id', '=', (string) $m['id'])
        ->get();

    $parentId = $m['parent_id'] !== null ? (string) $m['parent_id'] : null;
    $siblingIds = $childrenByParent[$parentId ?? 'root'] ?? [(string) $m['id']];
    $siblingIndex = array_search((string) $m['id'], $siblingIds, true);

    return [
        'id' => (string) $m['id'],
        'conversationId' => (string) $m['conversation_id'],
        'parentId' => $parentId,
        'role' => $m['role'],
        'content' => $m['content'],
        'provider' => $m['provider'],
        'model' => $m['model'],
        'createdAt' => to_iso8601_utc($m['created_at']),
        'attachments' => array_map(static fn(array $a) => [
            'id' => (string) $a['id'],
            'url' => '/' . $a['storage_path'],
            'mimeType' => $a['mime_type'],
            'filename' => $a['filename'],
        ], $attachments),
        'siblingIndex' => $siblingIndex,
        'siblingCount' => count($siblingIds),
        'siblingIds' => $siblingIds,
    ];
}, $window);

json_response(['messages' => $messages, 'hasMore' => $hasMore]);
