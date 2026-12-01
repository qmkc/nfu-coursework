<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/ChatStreaming.php';

$userId = require_login();

$body = read_json_body();
$conversationId = !empty($body['conversationId']) ? (string) $body['conversationId'] : null;
$messageId = !empty($body['messageId']) ? (string) $body['messageId'] : null;
$content = trim((string) ($body['content'] ?? ''));
$provider = (string) ($body['provider'] ?? '');
$model = (string) ($body['model'] ?? '');

if ($conversationId === null || $messageId === null || $content === '' || $provider === '' || $model === '') {
    error_response('缺少必要參數', 422);
}

assert_valid_provider_model($config, $provider, $model);

$conversation = Db::table('conversations')
    ->where('id', '=', $conversationId)
    ->where('user_id', '=', $userId)
    ->first();

if ($conversation === null) {
    error_response('對話不存在', 404);
}

$target = Db::table('messages')
    ->where('id', '=', $messageId)
    ->where('conversation_id', '=', $conversationId)
    ->first();

if ($target === null || $target['role'] !== 'user') {
    error_response('訊息不存在', 404);
}

// 新增同層的兄弟訊息而非覆蓋，原訊息與其後續仍保留，可用 switch-branch.php 切回去。
$newMessageId = Db::table('messages')->insert([
    'conversation_id' => $conversationId,
    'parent_id' => $target['parent_id'],
    'role' => 'user',
    'content' => $content,
]);

Db::table('conversations')
    ->where('id', '=', $conversationId)
    ->update(['active_leaf_id' => $newMessageId]);

start_sse_response();
stream_assistant_reply($config, $conversationId, $provider, $model, $newMessageId);
