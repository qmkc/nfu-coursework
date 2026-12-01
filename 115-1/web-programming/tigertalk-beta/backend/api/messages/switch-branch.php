<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/../../lib/MessageTree.php';

$userId = require_login();

$body = read_json_body();
$conversationId = !empty($body['conversationId']) ? (string) $body['conversationId'] : null;
$messageId = !empty($body['messageId']) ? (string) $body['messageId'] : null;

if ($conversationId === null || $messageId === null) {
    error_response('缺少必要參數', 422);
}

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

if ($target === null) {
    error_response('訊息不存在', 404);
}

$rows = Db::table('messages')
    ->where('conversation_id', '=', $conversationId)
    ->get();
$childrenByParent = group_children_by_parent($rows);

// 一路走到最新的子節點（leaf），切分支要看到該分支最後進度，不只是第一則訊息。
$leafId = $messageId;
while (!empty($childrenByParent[$leafId])) {
    $leafId = max($childrenByParent[$leafId]);
}

Db::table('conversations')
    ->where('id', '=', $conversationId)
    ->update(['active_leaf_id' => $leafId]);

json_response(['ok' => true]);
