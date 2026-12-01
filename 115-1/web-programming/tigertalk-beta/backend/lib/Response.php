<?php

function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function error_response(string $message, int $status = 400): never
{
    json_response(['error' => $message], $status);
}

// MySQL 回傳的 DATETIME 字串沒有時區標記，但實際存的是 UTC（見 Database::init），
// 這裡明確補上 "Z"，避免前端 new Date() 誤判成瀏覽器本地時區。
function to_iso8601_utc(string $mysqlDatetime): string
{
    return str_replace(' ', 'T', $mysqlDatetime) . 'Z';
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}
