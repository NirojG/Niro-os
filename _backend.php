<?php
declare(strict_types=1);

// Shared endpoint support. This file contains no configured credentials.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

function niro_reply(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function niro_error(int $status, string $message, bool $bridge = false): void {
    niro_reply($status, ['error' => $bridge ? ['message' => $message] : $message]);
}

function niro_request(array $methods, bool $bridge = false): string {
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    if (!in_array($method, $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        niro_error(405, 'This endpoint does not support that request method.', $bridge);
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $expected = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '');
    if (($origin !== '' && !hash_equals($expected, $origin)) || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        niro_error(403, 'Use this service from the Niro_OS website.', $bridge);
    }
    return $method;
}

function niro_json(int $maximum, bool $bridge = false): array {
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        niro_error(415, 'Send a JSON request.', $bridge);
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maximum) niro_error(413, 'The request is too large.', $bridge);
    $raw = file_get_contents('php://input', false, null, 0, $maximum + 1);
    if ($raw === false || strlen($raw) > $maximum) niro_error(413, 'The request is too large.', $bridge);
    $data = json_decode($raw, true);
    if (!is_array($data)) niro_error(400, 'The request must contain valid JSON.', $bridge);
    return $data;
}

function niro_valid_text($value, int $maximum): bool {
    if (!is_string($value) || trim($value) === '' || strlen($value) > $maximum * 4) return false;
    if (preg_match('//u', $value) !== 1 || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value)) return false;
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') <= $maximum : strlen($value) <= $maximum;
}

function niro_config(bool $bridge = false): array {
    $path = getenv('NIRO_OS_CONFIG') ?: dirname(__DIR__) . '/.niroos-private/config.php';
    $config = [];
    if (is_file($path)) {
        try {
            $loaded = require $path;
            if (is_array($loaded)) $config = $loaded;
        } catch (Throwable $error) {
            niro_error(503, 'This service is temporarily unavailable.', $bridge);
        }
    }
    $config['private_directory'] = dirname($path);
    $config['groq_api_key'] = getenv('NIRO_OS_GROQ_API_KEY') ?: ($config['groq_api_key'] ?? '');
    $config['ai_model'] = getenv('NIRO_OS_AI_MODEL') ?: ($config['ai_model'] ?? 'openai/gpt-oss-20b');
    $database = isset($config['database']) && is_array($config['database']) ? $config['database'] : [];
    foreach (['host', 'username', 'password', 'name'] as $name) {
        $database[$name] = getenv('NIRO_OS_DATABASE_' . strtoupper($name)) ?: ($database[$name] ?? ($name === 'host' ? 'localhost' : ''));
    }
    $config['database'] = $database;
    return $config;
}

function niro_rate(array $config, string $scope, int $limit, int $seconds, bool $bridge = false): void {
    $secret = $config['rate_secret'] ?? ($config['groq_api_key'] ?: ($config['database']['password'] ?? ''));
    if (!is_string($secret) || $secret === '') niro_error(503, 'This service is not configured on this preview yet.', $bridge);
    $directory = $config['private_directory'] . '/rate';
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
        niro_error(503, 'This service is temporarily unavailable.', $bridge);
    }
    $bucket = hash_hmac('sha256', $scope . ':' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), $secret);
    $file = @fopen($directory . '/' . $bucket . '.json', 'c+');
    if (!$file || !flock($file, LOCK_EX)) niro_error(503, 'This service is temporarily unavailable.', $bridge);
    $state = json_decode(stream_get_contents($file), true);
    $now = time();
    if (!is_array($state) || ($state['start'] ?? 0) <= $now - $seconds) $state = ['start' => $now, 'count' => 0];
    if (($state['count'] ?? 0) >= $limit) {
        flock($file, LOCK_UN); fclose($file);
        header('Retry-After: ' . max(1, $seconds - ($now - (int) $state['start'])));
        niro_error(429, 'Too many requests. Please wait before trying again.', $bridge);
    }
    $state['count']++;
    rewind($file); ftruncate($file, 0); fwrite($file, json_encode($state)); fflush($file);
    flock($file, LOCK_UN); fclose($file);
}

function niro_guest(): string {
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_name('NIROOSSESSION');
        session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off', 'httponly' => true, 'samesite' => 'Strict']);
        ini_set('session.use_strict_mode', '1');
        if (!session_start()) niro_error(503, 'A guest session could not be started.');
    }
    if (!isset($_SESSION['username']) || !is_string($_SESSION['username']) || !preg_match('/^Guest_[a-f0-9]{12}$/D', $_SESSION['username'])) {
        session_regenerate_id(true);
        $_SESSION['username'] = 'Guest_' . bin2hex(random_bytes(6));
    }
    $guest = $_SESSION['username'];
    session_write_close();
    return $guest;
}

function niro_database(array $config): mysqli {
    if (($config['community_enabled'] ?? true) !== true) niro_error(503, 'The community room is disabled in this local preview.');
    if (!extension_loaded('mysqli')) niro_error(503, 'The community service is unavailable on this server.');
    $dbConfig = $config['database'];
    foreach (['host', 'username', 'password', 'name'] as $field) {
        if (!is_string($dbConfig[$field] ?? null) || $dbConfig[$field] === '') niro_error(503, 'The community service is not configured on this preview yet.');
    }
    mysqli_report(MYSQLI_REPORT_OFF);
    try {
        $db = mysqli_init();
        if (!$db) niro_error(503, 'The community service is temporarily unavailable.');
        $db->options(MYSQLI_OPT_CONNECT_TIMEOUT, 5);
        if (!@$db->real_connect($dbConfig['host'], $dbConfig['username'], $dbConfig['password'], $dbConfig['name'])) {
            niro_error(503, 'The community service is temporarily unavailable.');
        }
        if (!$db->set_charset('utf8mb4')) niro_error(503, 'The community service is temporarily unavailable.');
        return $db;
    } catch (Throwable $error) {
        niro_error(503, 'The community service is temporarily unavailable.');
    }
}

function niro_safe_actions(string $reply): string {
    $apps = ['app-assistant', 'app-code', 'app-vision', 'app-wiki', 'app-calc', 'app-chat', 'app-meet', 'app-files', 'app-settings', 'app-sysmon', 'app-crypto', 'app-weather', 'app-notes', 'app-tasks', 'app-focus', 'app-terminal'];
    return preg_replace_callback('/<SYS_ACTION>(.*?)<\/SYS_ACTION>/s', function ($match) use ($apps): string {
        $action = json_decode($match[1], true);
        if (!is_array($action) || !in_array($action['cmd'] ?? '', ['OPEN_APP', 'CLOSE_APP'], true) || !in_array($action['arg'] ?? '', $apps, true)) return '';
        return '<SYS_ACTION>' . json_encode(['cmd' => $action['cmd'], 'arg' => $action['arg']], JSON_UNESCAPED_SLASHES) . '</SYS_ACTION>';
    }, $reply) ?? '';
}
