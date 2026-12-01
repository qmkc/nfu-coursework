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

require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Uuid.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/QueryBuilder.php';
require_once __DIR__ . '/../lib/Auth.php';

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

header('Content-Type: application/json; charset=utf-8');

$configPath = __DIR__ . '/../config.php';
if (!file_exists($configPath)) {
    error_response(
        'backend/config.php 不存在，請先從 backend/config.example.php 複製一份並填入資料庫與 API 金鑰設定。',
        500,
    );
}

/** @var array{db: array, providers: array} $config */
$config = require $configPath;

Database::init($config['db']);
