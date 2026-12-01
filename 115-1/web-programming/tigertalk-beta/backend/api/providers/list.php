<?php

declare(strict_types=1);

require_once __DIR__ . '/../_bootstrap.php';

require_login();

$providers = [];
foreach ($config['providers'] as $key => $providerConfig) {
    if (empty($providerConfig['apiKey'])) {
        continue;
    }

    $providers[] = [
        'id' => $key,
        'label' => $providerConfig['label'] ?? $key,
        'models' => array_map(
            static fn(array $m) => ['id' => $m['id'], 'label' => $m['label']],
            $providerConfig['models'] ?? [],
        ),
    ];
}

json_response(['providers' => $providers]);
