<?php

final class OpenAIProvider implements ChatProvider
{
    public function __construct(
        private readonly string $apiKey,
        private readonly string $baseUrl,
    ) {
    }

    public function streamChat(array $messages, string $model, callable $onChunk, ?string $systemPrompt = null): string
    {
        $accumulated = '';
        $buffer = '';
        $requestMessages = array_map(self::toRequestMessage(...), $messages);
        if ($systemPrompt !== null && $systemPrompt !== '') {
            array_unshift($requestMessages, ['role' => 'system', 'content' => $systemPrompt]);
        }

        $ch = curl_init(rtrim($this->baseUrl, '/') . '/chat/completions');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $this->apiKey,
            ],
            CURLOPT_POSTFIELDS => json_encode([
                'model' => $model,
                'messages' => $requestMessages,
                'stream' => true,
                // 沒設上限的話，一次串流可能無限生成，吃光 API 額度／費用。
                'max_tokens' => 4096,
            ], JSON_UNESCAPED_UNICODE),
            CURLOPT_WRITEFUNCTION => function ($handle, string $chunk) use (&$buffer, &$accumulated, $onChunk): int {
                if (connection_aborted()) {
                    return 0; // 回傳長度與 $chunk 不符，curl 就會中止這次傳輸
                }

                $buffer .= $chunk;
                while (($pos = strpos($buffer, "\n")) !== false) {
                    $line = rtrim(substr($buffer, 0, $pos), "\r");
                    $buffer = substr($buffer, $pos + 1);

                    if (!str_starts_with($line, 'data:')) {
                        continue;
                    }

                    $payload = trim(substr($line, 5));
                    if ($payload === '' || $payload === '[DONE]') {
                        continue;
                    }

                    $event = json_decode($payload, true);
                    $delta = $event['choices'][0]['delta']['content'] ?? null;
                    if (is_string($delta) && $delta !== '') {
                        $accumulated .= $delta;
                        $onChunk($delta);
                    }
                }

                return strlen($chunk);
            },
            CURLOPT_TIMEOUT => 120,
        ]);

        curl_exec($ch);
        $curlError = curl_error($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        if ($accumulated === '') {
            if ($httpCode >= 400) {
                throw new RuntimeException("OpenAI 請求失敗（ HTTP $httpCode ）：" . ($buffer !== '' ? $buffer : $curlError));
            }
            if ($curlError !== '' && !connection_aborted()) {
                throw new RuntimeException("OpenAI 請求失敗：$curlError");
            }
        }

        return $accumulated;
    }

    private static function toRequestMessage(array $message): array
    {
        if (empty($message['images'])) {
            return ['role' => $message['role'], 'content' => $message['content']];
        }

        $blocks = [];
        if ($message['content'] !== '') {
            $blocks[] = ['type' => 'text', 'text' => $message['content']];
        }
        foreach ($message['images'] as $image) {
            $blocks[] = [
                'type' => 'image_url',
                'image_url' => ['url' => "data:{$image['mimeType']};base64,{$image['data']}"],
            ];
        }

        return ['role' => $message['role'], 'content' => $blocks];
    }
}
