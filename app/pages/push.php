<?php
// Tarayıcıdan gelen abonelik kaydı / silme (JSON)
require_post_csrf();
header('Content-Type: application/json; charset=utf-8');
$u = current_user();
$in = json_decode((string)($_POST['payload'] ?? ''), true) ?: [];
$action = $in['action'] ?? 'subscribe';

if ($action === 'key') {
    echo json_encode(['key' => vapid_keys()['public']]);
    exit;
}
$endpoint = (string)($in['endpoint'] ?? '');
if (!preg_match('#^https://[^\s]{10,490}$#', $endpoint)) { http_response_code(400); echo '{"ok":false}'; exit; }

if ($action === 'unsubscribe') {
    q('DELETE FROM push_subscriptions WHERE endpoint = ? AND member_id = ?', [$endpoint, $u['id']]);
    echo '{"ok":true}';
    exit;
}
$p256 = (string)($in['keys']['p256dh'] ?? '');
$auth = (string)($in['keys']['auth'] ?? '');
if (!preg_match('/^[A-Za-z0-9_-]{80,100}$/', $p256) || !preg_match('/^[A-Za-z0-9_-]{16,30}$/', $auth)) { http_response_code(400); echo '{"ok":false}'; exit; }

q('DELETE FROM push_subscriptions WHERE endpoint = ?', [$endpoint]);
insert('push_subscriptions', [
    'member_id'  => $u['id'],
    'endpoint'   => $endpoint,
    'p256dh'     => $p256,
    'auth'       => $auth,
    'user_agent' => mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
    'created_at' => now(),
]);
audit('push.subscribe', 'member', (int)$u['id']);
echo '{"ok":true}';
exit;
