<?php
declare(strict_types=1);

// One-time CLI migration. Parse explicit legacy literals; never execute legacy PHP.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}

function migration_fail(string $message): void {
    fwrite(STDERR, $message . PHP_EOL);
    exit(1);
}

function migration_read(string $directory, string $filename): string {
    $path = $directory . DIRECTORY_SEPARATOR . $filename;
    if (is_link($path) || !is_file($path)) throw new RuntimeException('An expected legacy PHP file is missing or is a symbolic link.');
    $size = @filesize($path);
    if ($size === false || $size < 1 || $size > 131072) throw new RuntimeException('An expected legacy PHP file has an unsupported size.');
    $source = @file_get_contents($path);
    if ($source === false) throw new RuntimeException('An expected legacy PHP file could not be read.');
    return str_replace("\r\n", "\n", $source);
}

function migration_literal(string $source, string $variable): string {
    // The existing files use simple quoted strings. Expressions, escaped values,
    // interpolation, duplicate assignments, and missing values fail closed.
    $name = preg_quote($variable, '~');
    if (preg_match_all('~^\h*\$' . $name . '\h*=~m', $source) !== 1) throw new RuntimeException('Required legacy configuration has duplicate or missing assignments.');
    $pattern = '~^\h*\$' . $name . '\h*=\h*(?:"([^"\\\\$\r\n]*)"|\'([^\'\\\\\r\n]*)\')\h*;\h*(?://[^\r\n]*)?$~m';
    $count = preg_match_all($pattern, $source, $matches, PREG_SET_ORDER);
    if ($count !== 1) throw new RuntimeException('Required legacy configuration is missing, ambiguous, or not a simple literal.');
    $value = $matches[0][1] !== '' ? $matches[0][1] : ($matches[0][2] ?? '');
    if ($value === '' || strlen($value) > 4096 || preg_match('/[\x00-\x1F\x7F]/', $value)) throw new RuntimeException('Required legacy configuration has an unsupported value.');
    return $value;
}

try {
    if ($argc !== 2) throw new RuntimeException('Usage: php scripts/migrate-private-config.php /absolute/path/to/legacy-document-root');
    $argument = $argv[1];
    $absolute = isset($argument[0]) && ($argument[0] === '/' || preg_match('~^[A-Za-z]:[\\\\/]~', $argument));
    if (!$absolute || is_link($argument)) throw new RuntimeException('Pass an explicit absolute legacy document-root directory.');
    $documentRoot = realpath($argument);
    if ($documentRoot === false || !is_dir($documentRoot)) throw new RuntimeException('The legacy document-root directory does not exist.');
    if ($documentRoot === realpath(dirname(__DIR__))) throw new RuntimeException('Pass the legacy deployment directory, not this new checkout.');
    $parent = dirname($documentRoot);
    $privateDirectory = $parent . DIRECTORY_SEPARATOR . '.niroos-private';
    $target = $privateDirectory . DIRECTORY_SEPARATOR . 'config.php';
    if (file_exists($target) || is_link($target)) throw new RuntimeException('Private configuration already exists. Nothing was changed.');
    if (is_link($privateDirectory) || (file_exists($privateDirectory) && !is_dir($privateDirectory))) throw new RuntimeException('The private configuration directory is not a regular directory.');

    $bridge = migration_read($documentRoot, 'bridge.php');
    $chat = migration_read($documentRoot, 'chat_api.php');
    $heartbeat = migration_read($documentRoot, 'heartbeat.php');
    $providerKey = migration_literal($bridge, 'GROQ_API_KEY');
    if (!preg_match('/^gsk_[A-Za-z0-9_-]{20,}$/D', $providerKey)) throw new RuntimeException('The legacy provider key has an unsupported format.');
    $database = [];
    foreach (['host' => 'host', 'user' => 'username', 'pass' => 'password', 'dbname' => 'name'] as $old => $new) {
        $chatValue = migration_literal($chat, $old);
        $presenceValue = migration_literal($heartbeat, $old);
        if (!hash_equals($chatValue, $presenceValue)) throw new RuntimeException('The legacy community endpoints have different database configuration. Nothing was changed.');
        $database[$new] = $chatValue;
    }
    foreach (['host', 'username', 'name'] as $field) {
        if (strlen($database[$field]) > 255) throw new RuntimeException('The legacy database configuration has an unsupported length.');
    }
    $configuration = [
        'groq_api_key' => $providerKey,
        'ai_model' => 'openai/gpt-oss-20b',
        'database' => $database,
        'rate_secret' => bin2hex(random_bytes(32)),
        'community_enabled' => true,
    ];
    $output = "<?php\n// Private Niro_OS configuration, migrated from the explicit legacy document root.\nreturn " . var_export($configuration, true) . ";\n";
    $oldMask = umask(0077);
    if (!is_dir($privateDirectory) && !@mkdir($privateDirectory, 0700, false)) throw new RuntimeException('The private configuration directory could not be created.');
    if (realpath($privateDirectory) !== $privateDirectory || !@chmod($privateDirectory, 0700)) throw new RuntimeException('The private configuration directory could not be secured.');
    // Exclusive creation refuses overwrite even if another migration won a race.
    $handle = @fopen($target, 'x');
    if ($handle === false) throw new RuntimeException('Private configuration already exists or could not be created. Nothing was overwritten.');
    $created = true;
    if (!@chmod($target, 0600)) throw new RuntimeException('The private configuration file could not be secured.');
    $offset = 0;
    while ($offset < strlen($output)) {
        $written = fwrite($handle, substr($output, $offset));
        if ($written === false || $written === 0) throw new RuntimeException('The private configuration file could not be written.');
        $offset += $written;
    }
    if (!fflush($handle)) throw new RuntimeException('The private configuration file could not be completed.');
    fclose($handle);
    $handle = null;
    $created = false;
    umask($oldMask);
    fwrite(STDOUT, "Private configuration created outside the document root: " . $target . PHP_EOL);
    fwrite(STDOUT, "No provider or database requests were made.\n");
} catch (Throwable $error) {
    if (isset($handle) && is_resource($handle)) fclose($handle);
    if (!empty($created) && isset($target)) @unlink($target); // Only this run's incomplete exclusive file.
    if (isset($oldMask)) umask($oldMask);
    migration_fail($error->getMessage());
}
