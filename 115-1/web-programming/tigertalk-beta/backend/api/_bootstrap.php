<?php

declare(strict_types=1);

if (PHP_VERSION_ID < 80100) {
    // readonly 屬性、: never 回傳型別、first-class callable 語法（lib/ 下到處都是）
    // 都需要 PHP 8.1+；版本不足的話，下面 require_once 解析那些檔案時只會丟出看不懂
    // 的 Parse error，所以在這裡先攔下來，給一個看得懂的訊息。
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'error' => '此專案需要 PHP 8.1 以上版本（目前是 ' . PHP_VERSION . '），請更新 XAMPP 內建的 PHP 版本。',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

date_default_timezone_set('UTC');

// 不管 php.ini 怎麼設，都不讓錯誤訊息（路徑、SQL、堆疊）流到回應裡——那該進 log，不是給前端看。
ini_set('display_errors', '0');
error_reporting(E_ALL);

set_exception_handler(static function (Throwable $e): void {
    error_log((string) $e);
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['error' => '伺服器發生未預期的錯誤，請稍後再試。'], JSON_UNESCAPED_UNICODE);
    exit;
});

require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Uuid.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/QueryBuilder.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/RateLimiter.php';
require_once __DIR__ . '/../lib/AuditLog.php';

$configPath = __DIR__ . '/../config.php';
if (!file_exists($configPath)) {
    error_response(
        'backend/config.php 不存在，請先從 backend/config.example.php 複製一份並填入資料庫與 API 金鑰設定。',
        500,
    );
}

/** @var array{db: array, providers: array} $config */
$config = require $configPath;

// X-Forwarded-For / X-Forwarded-Proto 是用戶端自己送的標頭，可以隨便偽造——只有確定
// 前面有可信任的反向代理時才該信，預設關閉；開錯等於讓任何人都能偽造 IP，
// 繞過 RateLimiter、灌假資料到稽核日誌。
$trustProxy = (bool) ($config['app']['trustProxy'] ?? false);

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || ($trustProxy && strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

header('Content-Type: application/json; charset=utf-8');

// 同樣道理：trustProxy 關著時只信 REMOTE_ADDR，不然任何人都能偽造 IP。
function client_ip(): string
{
    global $trustProxy;

    if ($trustProxy) {
        $forwarded = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? null;
        if (is_string($forwarded) && $forwarded !== '') {
            return trim(explode(',', $forwarded)[0]);
        }
    }

    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

Database::init($config['db']);
