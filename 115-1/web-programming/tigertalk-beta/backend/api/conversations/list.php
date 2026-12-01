<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();

$rows = Db::table('conversations')
    ->where('user_id', '=', $userId)
    ->orderBy('updated_at', 'DESC')
    ->get();

$conversations = array_map(static fn(array $c) => [
    'id' => (string) $c['id'],
    'title' => $c['title'],
    'shareToken' => $c['share_token'] !== null ? (string) $c['share_token'] : null,
    'createdAt' => to_iso8601_utc($c['created_at']),
    'updatedAt' => to_iso8601_utc($c['updated_at']),
], $rows);

json_response(['conversations' => $conversations]);
