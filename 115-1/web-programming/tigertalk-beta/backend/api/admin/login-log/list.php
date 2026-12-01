<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

require_admin();

$limit = isset($_GET['limit']) ? max(1, min(100, (int) $_GET['limit'])) : 30;
$beforeId = isset($_GET['beforeId']) && $_GET['beforeId'] !== '' ? (string) $_GET['beforeId'] : null;

// id 是 UUIDv7，字串遞減排序等於按時間新到舊，跟 admin-log/list.php 用同一套規則。
$query = Db::table('login_audit_logs')->orderBy('id', 'DESC')->limit($limit + 1);
if ($beforeId !== null) {
    $query->where('id', '<', $beforeId);
}
$rows = $query->get();

$hasMore = count($rows) > $limit;
$rows = array_slice($rows, 0, $limit);

$logs = array_map(static function (array $r): array {
    return [
        'id' => (string) $r['id'],
        'userId' => $r['user_id'] !== null ? (string) $r['user_id'] : null,
        'email' => $r['email'],
        'event' => $r['event'],
        'ipAddress' => $r['ip_address'],
        'userAgent' => $r['user_agent'],
        'createdAt' => to_iso8601_utc($r['created_at']),
    ];
}, $rows);

json_response(['logs' => $logs, 'hasMore' => $hasMore]);
