<?php
// Configure OUTSIDE the public Niro_OS document root, never inside niro-os/.
// Production default: /home3/origamit/.niroos-private/config.php
// Local override: NIRO_OS_CONFIG=/absolute/path/to/.local/niroos-config.php
return [
    'groq_api_key' => '',
    'ai_model' => 'openai/gpt-oss-20b',
    'database' => [
        'host' => 'localhost',
        'username' => '',
        'password' => '',
        'name' => '',
    ],
    'rate_secret' => '', // A private random value, e.g. bin2hex(random_bytes(32)).
    'community_enabled' => true, // Set false for a local preview with no database access.
    // 'ca_bundle' => '/absolute/path/to/ca-bundle.pem', // Only if required by the runtime.
];
