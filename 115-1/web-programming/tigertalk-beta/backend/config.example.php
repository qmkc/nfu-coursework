<?php
// 複製成 config.php 並填入實際值；config.php 已加入 .gitignore，不會被提交。

return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'database' => 'tigertalk',
        'username' => 'tigertalk',
        'password' => 'tigertalk',
    ],

    // apiKey 留空即會從前端的模型選單隱藏該供應商。
    'providers' => [
        'openai' => [
            'label' => 'OpenAI',
            'apiKey' => '',
            'baseUrl' => 'https://api.openai.com/v1',
            'models' => [
                ['id' => 'gpt-4o-mini', 'label' => 'GPT-4o mini'],
                ['id' => 'gpt-4o', 'label' => 'GPT-4o'],
            ],
        ],
        'anthropic' => [
            'label' => 'Anthropic',
            'apiKey' => '',
            'baseUrl' => 'https://api.anthropic.com/v1',
            'models' => [
                ['id' => 'claude-opus-5', 'label' => 'Claude Opus 5'],
                ['id' => 'claude-sonnet-5', 'label' => 'Claude Sonnet 5'],
            ],
        ],
        'gemini' => [
            'label' => 'Gemini',
            'apiKey' => '',
            'baseUrl' => 'https://generativelanguage.googleapis.com/v1beta',
            'models' => [
                ['id' => 'gemini-3.5-flash-lite', 'label' => 'Gemini 3.5 Flash-lite'],
                ['id' => 'gemini-3.5-pro', 'label' => 'Gemini 3.5 Pro'],
            ],
        ],
    ],
];
