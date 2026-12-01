<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/MessageTree.php';

// 公開端點：故意不呼叫 require_login()，分享連結本身（share_token）就是憑證，
// 任何人拿到連結都能看，但只回傳該對話目前分支的內容，不洩漏 user_id 等資料。
$token = (string) ($_GET['token'] ?? '');
if ($token === '') {
    error_response('缺少 token', 422);
}

$conversation = Db::table('conversations')
    ->where('share_token', '=', $token)
    ->first();

if ($conversation === null) {
    error_response('找不到這個分享連結，對話可能已被取消分享', 404);
}

$rows = Db::table('messages')
    ->where('conversation_id', '=', (string) $conversation['id'])
    ->get();

$activeLeafId = $conversation['active_leaf_id'] !== null ? (string) $conversation['active_leaf_id'] : null;
$path = build_message_path(index_messages_by_id($rows), $activeLeafId);

$messages = array_map(static function (array $m): array {
    $attachments = Db::table('attachments')
        ->where('message_id', '=', (string) $m['id'])
        ->get();

    return [
        'id' => (string) $m['id'],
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
    ];
}, $path);

json_response([
    'title' => $conversation['title'],
    'sharedAt' => $conversation['shared_at'] !== null ? to_iso8601_utc($conversation['shared_at']) : null,
    'messages' => $messages,
]);
