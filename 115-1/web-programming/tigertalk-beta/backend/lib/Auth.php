<?php

function current_user_id(): ?string
{
    return isset($_SESSION['user_id']) ? (string) $_SESSION['user_id'] : null;
}

function require_login(): string
{
    $userId = current_user_id();
    if ($userId === null) {
        error_response('請先登入', 401);
    }
    return $userId;
}

// 呼叫前 Database::init() 一定已經跑過（_bootstrap.php 的順序保證），
// 所以這裡可以直接查 Db，不用再傳一份 PDO 進來。
function require_admin(): string
{
    $userId = require_login();
    $user = Db::table('users')->where('id', '=', $userId)->first();
    if ($user === null || !$user['is_admin']) {
        error_response('需要管理員權限', 403);
    }
    return $userId;
}
