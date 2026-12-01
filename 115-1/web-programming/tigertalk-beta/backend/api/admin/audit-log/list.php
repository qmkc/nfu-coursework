<?php

declare(strict_types=1);

require_once __DIR__ . '/../../_bootstrap.php';

require_admin();

$limit = isset($_GET['limit']) ? max(1, min(100, (int) $_GET['limit'])) : 30;
$beforeId = isset($_GET['beforeId']) && $_GET['beforeId'] !== '' ? (string) $_GET['beforeId'] : null;

// id 是 UUIDv7，字串遞減排序就是時間新到舊，跟 login-log/list.php 同一套規則。
$query = Db::table('admin_action_logs')->orderBy('id', 'DESC')->limit($limit + 1);
if ($beforeId !== null) {
    $query->where('id', '<', $beforeId);
}
$rows = $query->get();

$hasMore = count($rows) > $limit;
$rows = array_slice($rows, 0, $limit);

$logs = array_map(static function (array $r): array {
    return [
        'id' => (string) $r['id'],
        'adminUserId' => $r['admin_user_id'] !== null ? (string) $r['admin_user_id'] : null,
        'adminEmail' => $r['admin_email'],
        'action' => $r['action'],
        'targetUserId' => $r['target_user_id'] !== null ? (string) $r['target_user_id'] : null,
        'targetEmail' => $r['target_email'],
        'ipAddress' => $r['ip_address'],
        'userAgent' => $r['user_agent'],
        'details' => $r['details'] !== null ? json_decode((string) $r['details'], true) : null,
        'createdAt' => to_iso8601_utc($r['created_at']),
    ];
}, $rows);

json_response(['logs' => $logs, 'hasMore' => $hasMore]);
