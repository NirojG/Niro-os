<?php
declare(strict_types=1);
require __DIR__ . '/_backend.php';
niro_request(['GET']);
$config = niro_config();
niro_rate($config, 'presence', 60, 60);
$guest = niro_guest();
$db = niro_database($config);
$statement = $db->prepare('INSERT INTO live_visitors (username) VALUES (?) ON DUPLICATE KEY UPDATE last_seen = NOW()');
if (!$statement) niro_error(503, 'Presence information is temporarily unavailable.');
$statement->bind_param('s', $guest);
if (!$statement->execute()) niro_error(503, 'Presence information is temporarily unavailable.');
$statement->close();
// Presence is ephemeral. This preserves the existing 30-second expiry contract.
if (!$db->query('DELETE FROM live_visitors WHERE last_seen < (NOW() - INTERVAL 30 SECOND)')) niro_error(503, 'Presence information is temporarily unavailable.');
$result = $db->query('SELECT username FROM live_visitors ORDER BY last_seen DESC LIMIT 200');
if (!$result) niro_error(503, 'Presence information is temporarily unavailable.');
$users = [];
while ($row = $result->fetch_assoc()) {
    $name = (string) $row['username'];
    if (preg_match('/^Guest_[a-f0-9]{12}$/D', $name)) $users[] = $name;
}
$result->free();
$db->close();
niro_reply(200, $users);
