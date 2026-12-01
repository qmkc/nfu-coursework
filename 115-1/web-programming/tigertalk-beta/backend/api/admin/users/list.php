<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

require_admin();

$rows = Db::table('users')->orderBy('created_at', 'ASC')->get();

$users = array_map(static fn(array $u) => [
    'id' => (string) $u['id'],
    'email' => $u['email'],
    'displayName' => $u['display_name'],
    'isAdmin' => (bool) $u['is_admin'],
    'createdAt' => to_iso8601_utc($u['created_at']),
], $rows);

json_response(['users' => $users]);
