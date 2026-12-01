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
                    return [
                        'mimeType' => $a['mime_type'],
                        'data' => base64_encode((string) file_get_contents($path)),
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
