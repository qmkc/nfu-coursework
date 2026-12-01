<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

// 同一個 IP 短時間內灌太多註冊就先擋，避免被拿來做帳號垃圾或當 email 列舉的工具。
$rateLimitKey = 'register:' . client_ip();
if (RateLimiter::tooManyAttempts($rateLimitKey, 10, 600)) {
    error_response('嘗試次數過多，請稍後再試。', 429);
}
RateLimiter::recordAttempt($rateLimitKey);

$body = read_json_body();
$email = trim((string) ($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');
$displayName = trim((string) ($body['displayName'] ?? ''));

if ($email === '' || $password === '' || $displayName === '') {
    error_response('缺少必要參數', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    error_response('電子郵件格式不正確', 422);
}
if (strlen($password) < 8) {
    error_response('密碼至少需要 8 個字元', 422);
}

// 用 MySQL 具名鎖把「判斷是否第一個使用者」跟「寫入」綁成原子操作，不然兩個註冊請求
// 幾乎同時送達時可能都拿到管理員權限。error_response() 是 exit()、不會觸發 finally，
// 所以鎖的範圍故意不包含它——要先釋放鎖才能判斷要不要回錯誤。
$pdo = Database::pdo();
$lockStmt = $pdo->prepare("SELECT GET_LOCK('tigertalk_register', 5) AS acquired");
$lockStmt->execute();
if ((int) $lockStmt->fetchColumn() !== 1) {
    // 搶不到鎖就不能放行，不然等於沒鎖、race condition 又回來了；還沒拿到鎖也沒東西要釋放。
    error_response('系統忙碌中，請稍後再試一次。', 503);
}

$isFirstUser = Db::table('users')->limit(1)->get() === [];
$registrationClosed = !$isFirstUser && !($config['app']['allowRegistration'] ?? true);
$existing = $registrationClosed ? null : Db::table('users')->where('email', '=', $email)->first();

$userId = null;
if (!$registrationClosed && $existing === null) {
    $displayName = mb_substr($displayName, 0, 100);
    $userId = Db::table('users')->insert([
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'display_name' => $displayName,
        'is_admin' => $isFirstUser ? 1 : 0,
    ]);
}

$pdo->prepare("SELECT RELEASE_LOCK('tigertalk_register')")->execute();

if ($registrationClosed) {
    error_response('目前未開放自行註冊，請聯絡管理員建立帳號。', 403);
}
if ($existing !== null) {
    error_response('此電子郵件已被註冊', 409);
}

$_SESSION['user_id'] = $userId;
session_regenerate_id(true);

json_response([
    'user' => [
        'id' => $userId,
        'email' => $email,
        'displayName' => $displayName,
        'isAdmin' => $isFirstUser,
    ],
], 201);
