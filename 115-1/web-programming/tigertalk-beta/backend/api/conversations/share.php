<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'DELETE') {
    $id = (string) ($_GET['id'] ?? '');
    if ($id === '') {
        error_response('缺少 id', 422);
    }

    $updated = Db::table('conversations')
        ->where('id', '=', $id)
        ->where('user_id', '=', $userId)
        ->update(['share_token' => null, 'shared_at' => null]);

    if ($updated === 0) {
        error_response('對話不存在', 404);
    }

    json_response(['ok' => true]);
}

$body = read_json_body();
$id = (string) ($body['id'] ?? '');
if ($id === '') {
    error_response('缺少 id', 422);
}

$conversation = Db::table('conversations')
    ->where('id', '=', $id)
    ->where('user_id', '=', $userId)
    ->first();

if ($conversation === null) {
    error_response('對話不存在', 404);
}

// 已經分享過就回傳既有的 token，不要每次都換，否則先前發出去的連結會失效。
$shareToken = $conversation['share_token'] !== null
    ? (string) $conversation['share_token']
    : bin2hex(random_bytes(16));

Db::table('conversations')
    ->where('id', '=', $id)
    ->where('user_id', '=', $userId)
    ->update(['share_token' => $shareToken, 'shared_at' => date('Y-m-d H:i:s')]);

json_response(['shareToken' => $shareToken]);
