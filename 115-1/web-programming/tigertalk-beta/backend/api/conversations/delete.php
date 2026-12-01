<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();
$id = (string) ($_GET['id'] ?? '');

if ($id === '') {
    error_response('缺少 id', 422);
}

$deleted = Db::table('conversations')
    ->where('id', '=', $id)
    ->where('user_id', '=', $userId)
    ->delete();

if ($deleted === 0) {
    error_response('對話不存在', 404);
}

json_response(['ok' => true]);
