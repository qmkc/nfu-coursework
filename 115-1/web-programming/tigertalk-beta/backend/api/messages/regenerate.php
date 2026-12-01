<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/ChatStreaming.php';

$userId = require_login();

$body = read_json_body();
$conversationId = !empty($body['conversationId']) ? (string) $body['conversationId'] : null;
$provider = (string) ($body['provider'] ?? '');
$model = (string) ($body['model'] ?? '');

if ($conversationId === null || $provider === '' || $model === '') {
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

$activeLeafId = $conversation['active_leaf_id'] !== null ? (string) $conversation['active_leaf_id'] : null;
$activeLeaf = $activeLeafId !== null
    ? Db::table('messages')->where('id', '=', $activeLeafId)->first()
    : null;

if ($activeLeaf === null || $activeLeaf['role'] !== 'assistant' || $activeLeaf['parent_id'] === null) {
    error_response('沒有可重新產生的訊息', 422);
}

// 重新產生不會刪除舊回覆，而是在同一個使用者訊息下新增兄弟訊息。
$parentUserMessageId = (string) $activeLeaf['parent_id'];

start_sse_response();
stream_assistant_reply($config, $conversationId, $provider, $model, $parentUserMessageId);
