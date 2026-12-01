<?php

final class AnthropicProvider implements ChatProvider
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
        $currentEvent = 'message';
        $requestMessages = array_map(self::toRequestMessage(...), $messages);

        // Anthropic 的 system prompt 是獨立欄位，不放在 messages 裡。
        $requestBody = [
            'model' => $model,
            'max_tokens' => 4096,
            'messages' => $requestMessages,
            'stream' => true,
        ];
        if ($systemPrompt !== null && $systemPrompt !== '') {
            $requestBody['system'] = $systemPrompt;
        }

        $ch = curl_init(rtrim($this->baseUrl, '/') . '/messages');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-api-key: ' . $this->apiKey,
                'anthropic-version: 2023-06-01',
            ],
            CURLOPT_POSTFIELDS => json_encode($requestBody, JSON_UNESCAPED_UNICODE),
            CURLOPT_WRITEFUNCTION => function ($handle, string $chunk) use (&$buffer, &$accumulated, &$currentEvent, $onChunk): int {
                if (connection_aborted()) {
                    return 0;
                }

                $buffer .= $chunk;
                while (($pos = strpos($buffer, "\n")) !== false) {
                    $line = rtrim(substr($buffer, 0, $pos), "\r");
                    $buffer = substr($buffer, $pos + 1);

                    if ($line === '') {
                        $currentEvent = 'message';
                        continue;
                    }

                    if (str_starts_with($line, 'event:')) {
                        $currentEvent = trim(substr($line, 6));
                        continue;
                    }

                    if (!str_starts_with($line, 'data:')) {
                        continue;
                    }

                    $payload = trim(substr($line, 5));
                    $event = json_decode($payload, true);
                    $isTextDelta = $currentEvent === 'content_block_delta'
                        && is_array($event)
                        && ($event['delta']['type'] ?? null) === 'text_delta';

                    if ($isTextDelta) {
                        $delta = (string) $event['delta']['text'];
                        if ($delta !== '') {
                            $accumulated .= $delta;
                            $onChunk($delta);
                        }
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
                throw new RuntimeException("Anthropic 請求失敗（ HTTP $httpCode ）：" . ($buffer !== '' ? $buffer : $curlError));
            }
            if ($curlError !== '' && !connection_aborted()) {
                throw new RuntimeException("Anthropic 請求失敗：$curlError");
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
        foreach ($message['images'] as $image) {
            $blocks[] = [
                'type' => 'image',
                'source' => [
                    'type' => 'base64',
                    'media_type' => $image['mimeType'],
                    'data' => $image['data'],
                ],
            ];
        }
        if ($message['content'] !== '') {
            $blocks[] = ['type' => 'text', 'text' => $message['content']];
        }

        return ['role' => $message['role'], 'content' => $blocks];
    }
}
