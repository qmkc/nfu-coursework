<?php

// 記錄管理員對其他帳號做的動作（建立／刪除／改資料／升降管理員），讓事後出事時
// 查得到「誰、什麼時候、從哪個 IP、對誰做了什麼」，而不是完全沒有紀錄。
final class AuditLog
{
    public static function record(
        string $adminUserId,
        string $action,
        ?string $targetUserId = null,
        ?string $targetEmail = null,
        array $details = [],
    ): void {
        $admin = Db::table('users')->where('id', '=', $adminUserId)->first();

        Db::table('admin_action_logs')->insert([
            'admin_user_id' => $adminUserId,
            'admin_email' => $admin['email'] ?? '(unknown)',
            'action' => $action,
            'target_user_id' => $targetUserId,
            'target_email' => $targetEmail,
            'ip_address' => client_ip(),
            'user_agent' => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
            'details' => $details === [] ? null : json_encode($details, JSON_UNESCAPED_UNICODE),
        ]);
    }

    // 登入/登出事件跟上面「管理員對別人做了什麼」性質不同，寫進獨立的 login_audit_logs 表。
    // $userId 在登入失敗時可能是 null（email 不存在）。
    public static function recordAuth(?string $userId, string $email, string $event): void
    {
        Db::table('login_audit_logs')->insert([
            'user_id' => $userId,
            'email' => $email,
            'event' => $event,
            'ip_address' => client_ip(),
            'user_agent' => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
        ]);
    }
}
