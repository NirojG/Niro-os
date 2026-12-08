<?php
declare(strict_types=1);
require __DIR__ . '/_backend.php';
$method = niro_request(['GET', 'POST']);
$message = null;
if ($method === 'POST') {
    $data = niro_json(12288);
    if (!niro_valid_text($data['message'] ?? null, 2000)) niro_error(400, 'Enter a public message of up to 2,000 characters.');
    $message = trim($data['message']);
}
$config = niro_config();
niro_rate($config, $method === 'POST' ? 'chat-write' : 'chat-read', $method === 'POST' ? 12 : 120, 60);
$sender = niro_guest();
$db = niro_database($config);
if ($method === 'POST') {
    $statement = $db->prepare('INSERT INTO global_chat (sender, message) VALUES (?, ?)');
    if (!$statement) niro_error(503, 'The community room is temporarily unavailable.');
    $statement->bind_param('ss', $sender, $message);
    if (!$statement->execute()) niro_error(503, 'Your message could not be saved. Please try again later.');
    $statement->close();
    $db->close();
    niro_reply(200, ['status' => 'Message posted to the public community room.']);
}
$result = $db->query("SELECT sender, message, DATE_FORMAT(timestamp, '%H:%i') AS time FROM (SELECT id, sender, message, timestamp FROM global_chat ORDER BY id DESC LIMIT 50) recent ORDER BY id ASC");
if (!$result) niro_error(503, 'The community room is temporarily unavailable.');
$messages = [];
while ($row = $result->fetch_assoc()) {
    $messages[] = ['sender' => (string) $row['sender'], 'message' => (string) $row['message'], 'time' => (string) ($row['time'] ?? '00:00'), 'isMe' => $row['sender'] === $sender];
}
$result->free();
$db->close();
// Send JSON strings, not HTML. The frontend renders all message fields as text.
niro_reply(200, $messages);
