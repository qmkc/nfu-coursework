<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$body = read_json_body();
$id = (string) ($body['id'] ?? '');
$title = trim((string) ($body['title'] ?? ''));

if ($id === '' || $title === '') {
    error_response('缺少必要參數', 422);
}

$updated = Db::table('conversations')
    ->where('id', '=', $id)
    ->where('user_id', '=', $userId)
    ->update(['title' => mb_substr($title, 0, 255)]);

if ($updated === 0) {
    error_response('對話不存在', 404);
}

json_response(['ok' => true]);
