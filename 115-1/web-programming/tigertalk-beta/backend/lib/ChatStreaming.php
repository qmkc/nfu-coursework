<?php

require_once __DIR__ . '/providers/ProviderInterface.php';
require_once __DIR__ . '/providers/OpenAIProvider.php';
require_once __DIR__ . '/providers/AnthropicProvider.php';
require_once __DIR__ . '/providers/GeminiProvider.php';
require_once __DIR__ . '/providers/ProviderFactory.php';
require_once __DIR__ . '/MessageTree.php';
require_once __DIR__ . '/SystemPrompt.php';

function start_sse_response(): void
{
    // 關掉「客戶端斷線就終止腳本」，改由 connection_aborted() 自行偵測，
    // 這樣斷線時仍能把已產生的部分內容存下來。
    ignore_user_abort(true);

    header('Content-Type: text/event-stream');
    header('Cache-Control: no-cache');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no');
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    ini_set('zlib.output_compression', '0');
}

function send_sse(string $event, array $data): void
{
    echo "event: $event\n";
    echo 'data: ' . json_encode($data, JSON_UNESCAPED_UNICODE) . "\n\n";
    @flush();
}

// providers/list.php 只是把允許清單顯示給前端，沒有東西真的檢查用戶端送回來的
// provider/model——沒擋的話任何人都能用伺服器的 API 金鑰打未開放的模型
// （Gemini 甚至會把 model 直接拼進 URL path）。
function assert_valid_provider_model(array $config, string $providerKey, string $model): void
{
    $models = $config['providers'][$providerKey]['models'] ?? null;
    if (!is_array($models)) {
        error_response('不支援的供應商', 422);
    }

    $allowedIds = array_column($models, 'id');
    if (!in_array($model, $allowedIds, true)) {
        error_response('不支援的模型', 422);
    }
}

// 餵給供應商的對話歷史只取 $leafMessageId 這條分支路徑，不是整個對話的所有訊息，
// 否則編輯／重新產生留下的其他分支會混進同一次請求裡。
function stream_assistant_reply(
    array $config,
    string $conversationId,
    string $providerKey,
    string $model,
    string $leafMessageId,
): void {
    $allRows = Db::table('messages')
        ->where('conversation_id', '=', $conversationId)
        ->get();
    $path = build_message_path(index_messages_by_id($allRows), $leafMessageId);

    $providerMessages = array_map(
        static function (array $m): array {
            $entry = ['role' => $m['role'], 'content' => $m['content']];

            $attachments = Db::table('attachments')
                ->where('message_id', '=', (string) $m['id'])
                ->get();

            if ($attachments !== []) {
                $entry['images'] = array_map(static function (array $a): array {
                    $path = __DIR__ . '/../' . $a['storage_path'];
                    // 優先讀 uploads/create.php 存的 .b64 快取，省得每輪對話重新編碼；
                    // 舊附件沒有快取檔就照舊即時編碼。
                    $cachedPath = $path . '.b64';
                    $data = is_file($cachedPath)
                        ? (string) file_get_contents($cachedPath)
                        : base64_encode((string) file_get_contents($path));
                    return [
                        'mimeType' => $a['mime_type'],
                        'data' => $data,
                    ];
                }, $attachments);
            }

            return $entry;
        },
        $path,
    );

    try {
        $provider = ProviderFactory::make($providerKey, $config);
        $content = $provider->streamChat(
            $providerMessages,
            $model,
            static function (string $delta): void {
                send_sse('message', ['delta' => $delta]);
            },
            OUTPUT_CAPABILITIES_SYSTEM_PROMPT,
        );
    } catch (RuntimeException $e) {
        send_sse('error', ['error' => $e->getMessage()]);
        return;
    }

    $assistantMessageId = Db::table('messages')->insert([
        'conversation_id' => $conversationId,
        'parent_id' => $leafMessageId,
        'role' => 'assistant',
        'content' => $content,
        'provider' => $providerKey,
        'model' => $model,
    ]);

    Db::table('conversations')
        ->where('id', '=', $conversationId)
        ->update([
            'updated_at' => gmdate('Y-m-d H:i:s'),
            'active_leaf_id' => $assistantMessageId,
        ]);

    send_sse('done', [
        'conversationId' => $conversationId,
        'userMessageId' => $leafMessageId,
        'assistantMessageId' => $assistantMessageId,
    ]);
}
