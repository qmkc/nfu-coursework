<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$body = read_json_body();
$email = trim((string) ($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');

if ($email === '' || $password === '') {
    error_response('缺少必要參數', 422);
}

// 同一個 IP 在短時間內登入失敗太多次就先擋一下，避免密碼被暴力猜。
$rateLimitKey = 'login:' . client_ip();
if (RateLimiter::tooManyAttempts($rateLimitKey, 20, 300)) {
    error_response('嘗試次數過多，請稍後再試。', 429);
}

$user = Db::table('users')->where('email', '=', $email)->first();

// email 不存在時也跑一次假 hash 的 password_verify，不然「帳號不存在」會比「密碼錯誤」快很多，
// 等於讓人能用時間差猜哪些 email 已經註冊。
$hashToCheck = $user['password_hash'] ?? '$2y$10$MmQplwcWzny761v.jjvjbeV9ZdRouDorRf1DNN6KOM3KBkNWwrv3i';
$passwordOk = password_verify($password, $hashToCheck);

if ($user === null || !$passwordOk) {
    RateLimiter::recordAttempt($rateLimitKey);
    AuditLog::recordAuth($user !== null ? (string) $user['id'] : null, $email, 'login_failed');
    error_response('電子郵件或密碼錯誤', 401);
}

$_SESSION['user_id'] = (string) $user['id'];
session_regenerate_id(true);

AuditLog::recordAuth((string) $user['id'], $email, 'login_success');

json_response([
    'user' => [
        'id' => (string) $user['id'],
        'email' => $user['email'],
        'displayName' => $user['display_name'],
        'isAdmin' => (bool) $user['is_admin'],
    ],
]);
