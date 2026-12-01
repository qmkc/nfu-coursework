<?php

// 簡單的固定視窗節流器：記錄嘗試時間，超過次數就擋。
// 不用 Redis/APCu——這個專案常跑在一般 shared hosting/XAMPP，只保證有 MySQL。
final class RateLimiter
{
    public static function tooManyAttempts(string $key, int $maxAttempts, int $windowSeconds): bool
    {
        $cutoff = gmdate('Y-m-d H:i:s', time() - $windowSeconds);
        $count = Db::table('rate_limit_attempts')
            ->where('key_hash', '=', self::hash($key))
            ->where('created_at', '>=', $cutoff)
            ->get();
        return count($count) >= $maxAttempts;
    }

    public static function recordAttempt(string $key): void
    {
        Db::table('rate_limit_attempts')->insert([
            'key_hash' => self::hash($key),
            'created_at' => gmdate('Y-m-d H:i:s'),
        ]);

        // 順手清掉舊紀錄，不然這張表只會一直長大。機率性清理就夠，不用每次都算整張表。
        if (random_int(1, 20) === 1) {
            Database::pdo()
                ->prepare('DELETE FROM rate_limit_attempts WHERE created_at < :cutoff')
                ->execute(['cutoff' => gmdate('Y-m-d H:i:s', time() - 3600)]);
        }
    }

    private static function hash(string $key): string
    {
        return hash('sha256', $key);
    }
}
