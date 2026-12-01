<?php

final class GeminiProvider implements ChatProvider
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
        $requestContents = array_map(self::toRequestContent(...), $messages);

        // $model 理論上已過白名單檢查，rawurlencode 只是多一層防線，避免萬一檢查
        // 被漏掉時 "/" 之類字元把請求導到其他路徑。
        $url = rtrim($this->baseUrl, '/') . '/models/' . rawurlencode($model) . ':streamGenerateContent?alt=sse';

        // Gemini 的 system prompt 也是獨立欄位，不放在 contents 裡。
        $requestBody = [
            'contents' => $requestContents,
            // 沒設上限的話，一次串流可能無限生成，吃光 API 額度／費用。
            'generationConfig' => ['maxOutputTokens' => 4096],
        ];
        if ($systemPrompt !== null && $systemPrompt !== '') {
            $requestBody['systemInstruction'] = ['parts' => [['text' => $systemPrompt]]];
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $this->apiKey,
            ],
            CURLOPT_POSTFIELDS => json_encode($requestBody, JSON_UNESCAPED_UNICODE),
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
                    $event = json_decode($payload, true);
                    if (!is_array($event)) {
                        continue;
                    }

                    $parts = $event['candidates'][0]['content']['parts'] ?? [];
                    $delta = '';
                    foreach ($parts as $part) {
                        if (isset($part['text'])) {
                            $delta .= (string) $part['text'];
                        }
                    }
                    if ($delta !== '') {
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
                throw new RuntimeException("Gemini 請求失敗（ HTTP $httpCode ）：" . ($buffer !== '' ? $buffer : $curlError));
            }
            if ($curlError !== '' && !connection_aborted()) {
                throw new RuntimeException("Gemini 請求失敗：$curlError");
            }
        }

        return $accumulated;
    }

    private static function toRequestContent(array $message): array
    {
        $role = $message['role'] === 'assistant' ? 'model' : 'user'; // Gemini 用 "model" 不是 "assistant"

        $parts = [];
        foreach ($message['images'] ?? [] as $image) {
            $parts[] = [
                'inline_data' => [
                    'mime_type' => $image['mimeType'],
                    'data' => $image['data'],
                ],
            ];
        }
        if ($message['content'] !== '') {
            $parts[] = ['text' => $message['content']];
        }

        return ['role' => $role, 'parts' => $parts];
    }
}
