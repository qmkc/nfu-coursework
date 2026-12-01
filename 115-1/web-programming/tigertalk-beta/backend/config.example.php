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

    // 一般站台設定；兩個鍵都是可選的，省略其中任何一個（或整個 'app' 區塊）
    // 都會套用下面註解寫的預設值，現有的部署不用特別補上這段也能照常運作。
    'app' => [
        // 設成 false 會關閉自行註冊——/api/auth/register.php 一律回 403，
        // 適合教學部署：帳號先由老師建好，不開放陌生人自己申請。預設 true。
        'allowRegistration' => true,
        // 單次上傳檔案大小上限（bytes），對應 uploads/create.php 的檢查。預設 8MB。
        'maxUploadSizeBytes' => 8 * 1024 * 1024,
        // 只有部署在可信任的反向代理（Nginx、Cloudflare 等）後面才設成 true——
        // 那種代理會把用戶端自己送的 X-Forwarded-For/-Proto 洗掉、換成真實值。
        // 瀏覽器直接打到這台 PHP（預設狀況）千萬不要開，不然任何人都能偽造 IP，
        // 繞過登入/註冊的 RateLimiter、灌假資料進稽核日誌。預設 false。
        'trustProxy' => false,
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
