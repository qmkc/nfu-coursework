<?php

// 用 UUIDv7（時間戳記＋亂數）而非 v4：分支功能要用字串排序／比較判斷
// 「哪個兄弟節點較新」，v7 開頭就是毫秒時間戳記，天生就能這樣排序。
function uuid7(): string
{
    $unixMs = (int) round(microtime(true) * 1000);
    $timeBytes = substr(pack('J', $unixMs), 2, 6); // 48 bit 時間戳記

    $rand = random_bytes(10);
    $rand[0] = chr((ord($rand[0]) & 0x0f) | 0x70); // version 7
    $rand[2] = chr((ord($rand[2]) & 0x3f) | 0x80); // variant 10

    $hex = bin2hex($timeBytes . $rand);

    return sprintf(
        '%s-%s-%s-%s-%s',
        substr($hex, 0, 8),
        substr($hex, 8, 4),
        substr($hex, 12, 4),
        substr($hex, 16, 4),
        substr($hex, 20, 12),
    );
}
