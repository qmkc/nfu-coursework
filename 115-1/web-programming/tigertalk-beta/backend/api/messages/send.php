<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/ChatStreaming.php';

$userId = require_login();

$body = read_json_body();
$content = trim((string) ($body['content'] ?? ''));
$provider = (string) ($body['provider'] ?? '');
$model = (string) ($body['model'] ?? '');
$conversationId = !empty($body['conversationId']) ? (string) $body['conversationId'] : null;
$attachmentIds = is_array($body['attachmentIds'] ?? null) ? $body['attachmentIds'] : [];

if (($content === '' && $attachmentIds === []) || $provider === '' || $model === '') {
    error_response('缺少必要參數', 422);
}

assert_valid_provider_model($config, $provider, $model);

if ($conversationId !== null) {
    $conversation = Db::table('conversations')
        ->where('id', '=', $conversationId)
        ->where('user_id', '=', $userId)
        ->first();
    if ($conversation === null) {
        error_response('對話不存在', 404);
    }
    $parentId = $conversation['active_leaf_id'] !== null ? (string) $conversation['active_leaf_id'] : null;
} else {
    $conversationId = Db::table('conversations')->insert([
        'user_id' => $userId,
        'title' => $content !== '' ? mb_substr($content, 0, 40) : '圖片對話',
    ]);
    $parentId = null;
}

$userMessageId = Db::table('messages')->insert([
    'conversation_id' => $conversationId,
    'parent_id' => $parentId,
    'role' => 'user',
    'content' => $content,
]);

foreach ($attachmentIds as $attachmentId) {
    // 附件要先確認還沒被別的訊息領走，不然傳一個已經貼在舊訊息上的 attachmentId
    // 會把圖片偷偷轉接過來（舊訊息的圖就消失了）。
    $attachment = Db::table('attachments')
        ->where('id', '=', (string) $attachmentId)
        ->where('user_id', '=', $userId)
        ->first();
    if ($attachment !== null && $attachment['message_id'] === null) {
        Db::table('attachments')
            ->where('id', '=', (string) $attachmentId)
            ->update(['message_id' => $userMessageId]);
    }
}

// 先指到使用者訊息，之後 stream_assistant_reply() 成功才會再指到助理回覆，
// 這樣中途失敗也不會留下過期的 active_leaf_id。
Db::table('conversations')
    ->where('id', '=', $conversationId)
    ->update(['active_leaf_id' => $userMessageId]);

start_sse_response();
stream_assistant_reply($config, $conversationId, $provider, $model, $userMessageId);
