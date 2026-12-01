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
