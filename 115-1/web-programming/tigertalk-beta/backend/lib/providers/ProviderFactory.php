<?php

final class ProviderFactory
{
    public static function make(string $providerKey, array $config): ChatProvider
    {
        $providerConfig = $config['providers'][$providerKey] ?? null;
        if ($providerConfig === null || empty($providerConfig['apiKey'])) {
            throw new RuntimeException("供應商「 $providerKey 」尚未設定或缺少 API 金鑰");
        }

        return match ($providerKey) {
            'openai' => new OpenAIProvider($providerConfig['apiKey'], $providerConfig['baseUrl']),
            'anthropic' => new AnthropicProvider($providerConfig['apiKey'], $providerConfig['baseUrl']),
            'gemini' => new GeminiProvider($providerConfig['apiKey'], $providerConfig['baseUrl']),
            default => throw new RuntimeException("不支援的供應商：$providerKey"),
        };
    }
}
