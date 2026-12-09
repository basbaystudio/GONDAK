<?php
/**
 * Dijispark admin paneli için uzaktan aç/kapa uç noktası.
 *
 *   POST /gondak/control.php
 *   Authorization: Bearer <control_token>
 *   Content-Type: application/json
 *   {"action": "status" | "enable" | "disable", "message": "isteğe bağlı kapalı mesajı"}
 *
 * Yanıt: {"ok":true,"enabled":true|false,"message":"...","changed_at":"..."}
 */
declare(strict_types=1);

define('APP_ROOT', __DIR__);
date_default_timezone_set('Europe/Istanbul');
$GLOBALS['CONFIG'] = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
require __DIR__ . '/app/helpers.php';
require __DIR__ . '/app/state.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') out(405, ['ok' => false, 'error' => 'POST gerekli']);

$token = (string)cfg('control_token', '');
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if ($auth === '' && function_exists('getallheaders')) {
    foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $auth = $v;
}
$given = preg_match('/^Bearer\s+(\S+)$/i', $auth, $mm) ? $mm[1] : (string)($_POST['token'] ?? '');

if (strlen($token) < 32 || !hash_equals($token, $given)) {
    usleep(random_int(200000, 500000));
    out(401, ['ok' => false, 'error' => 'Yetkisiz']);
}

$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) $in = $_POST;
$action = (string)($in['action'] ?? 'status');

$state = match ($action) {
    'enable'  => set_app_state(true, 'Dijispark paneli'),
    'disable' => set_app_state(false, 'Dijispark paneli', (string)($in['message'] ?? '')),
    'status'  => app_state(),
    default   => out(400, ['ok' => false, 'error' => 'Geçersiz işlem']),
};

$log = rtrim((string)cfg('storage_path', __DIR__ . '/storage'), '/') . '/control.log';
if ($action !== 'status') @file_put_contents($log, date('c') . " $action " . ($_SERVER['REMOTE_ADDR'] ?? '') . "\n", FILE_APPEND | LOCK_EX);

out(200, ['ok' => true] + $state);
