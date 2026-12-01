<?php

function index_messages_by_id(array $rows): array
{
    $byId = [];
    foreach ($rows as $row) {
        $byId[(string) $row['id']] = $row;
    }
    return $byId;
}

// 從 leaf 沿 parent_id 往回走到根，回傳 root→leaf 順序：
// 「目前對話」指的是這一條分支路徑，不是整個對話樹的所有訊息。
function build_message_path(array $rowsById, ?string $leafId): array
{
    $path = [];
    $cursor = $leafId;
    while ($cursor !== null && isset($rowsById[$cursor])) {
        $row = $rowsById[$cursor];
        $path[] = $row;
        $cursor = $row['parent_id'] !== null ? (string) $row['parent_id'] : null;
    }
    return array_reverse($path);
}

// 依 parent_id 分組，根層訊息（parent_id 為 NULL）歸到 'root'（不會跟真實 UUID 撞名）。
// id 是 UUIDv7，字串排序即為建立時間順序，不用額外取時間欄位排。
function group_children_by_parent(array $rows): array
{
    $childrenByParent = [];
    foreach ($rows as $row) {
        $key = $row['parent_id'] !== null ? (string) $row['parent_id'] : 'root';
        $childrenByParent[$key][] = (string) $row['id'];
    }
    foreach ($childrenByParent as &$ids) {
        sort($ids, SORT_STRING);
    }
    unset($ids);
    return $childrenByParent;
}
