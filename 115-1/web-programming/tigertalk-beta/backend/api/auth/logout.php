<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

// 要在 session_destroy() 之前讀，銷毀之後就沒有 user_id 可查了。
$userId = current_user_id();
if ($userId !== null) {
    $user = Db::table('users')->where('id', '=', $userId)->first();
    if ($user !== null) {
        AuditLog::recordAuth($userId, $user['email'], 'logout');
    }
}

$_SESSION = [];
session_destroy();

json_response(['ok' => true]);
