<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

$userId = require_login();

const MAX_SIZE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_EXTENSIONS = [
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
    'image/gif' => 'gif',
    'image/webp' => 'webp',
];

$file = $_FILES['file'] ?? null;
if ($file === null || !is_uploaded_file($file['tmp_name'] ?? '')) {
    error_response('缺少檔案', 422);
}

if ((int) $file['error'] !== UPLOAD_ERR_OK) {
    error_response('檔案上傳失敗', 422);
}

if ((int) $file['size'] > MAX_SIZE_BYTES) {
    error_response('檔案大小超過 8MB 上限', 422);
}

$mimeType = (string) (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
$extension = ALLOWED_MIME_EXTENSIONS[$mimeType] ?? null;
if ($extension === null) {
    error_response('只支援 PNG、JPEG、GIF、WEBP 圖片', 422);
}

$uploadsRoot = __DIR__ . '/../../uploads';
$userDir = $uploadsRoot . '/' . $userId;
if (!is_dir($userDir) && !mkdir($userDir, 0775, true) && !is_dir($userDir)) {
    error_response('無法建立上傳目錄', 500);
}

$storedName = bin2hex(random_bytes(16)) . '.' . $extension;
$destination = $userDir . '/' . $storedName;

if (!move_uploaded_file($file['tmp_name'], $destination)) {
    error_response('無法儲存檔案', 500);
}

$storagePath = 'uploads/' . $userId . '/' . $storedName;

$attachmentId = Db::table('attachments')->insert([
    'user_id' => $userId,
    'message_id' => null,
    'filename' => (string) $file['name'],
    'mime_type' => $mimeType,
    'size_bytes' => (int) $file['size'],
    'storage_path' => $storagePath,
]);

json_response([
    'id' => $attachmentId,
    'url' => '/' . $storagePath,
    'mimeType' => $mimeType,
    'filename' => (string) $file['name'],
]);
