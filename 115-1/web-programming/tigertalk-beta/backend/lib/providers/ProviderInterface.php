<?php

interface ChatProvider
{
    // $onChunk 收到的文字已統一成純文字，不管各供應商原本的串流格式。
    public function streamChat(array $messages, string $model, callable $onChunk, ?string $systemPrompt = null): string;
}
