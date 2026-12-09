<?php
declare(strict_types=1);

require __DIR__ . '/app/bootstrap.php';

if (!is_file(APP_ROOT . '/storage/installed.lock')) {
    header('Location: install.php');
    exit;
}

$routes = [
    'login', 'logout', 'dashboard', 'profile', 'password',
    'members', 'member', 'member_edit', 'member_account', 'member_delete',
    'member_training', 'member_doc', 'member_agreement',
    'file', 'photo', 'export',
    'attendance', 'meeting',
    'trainings', 'agreements', 'roles', 'audit',
    'calendar', 'push', 'notify', 'system',
];

$r = get('r', 'dashboard');
if (!in_array($r, $routes, true)) $r = 'dashboard';

// Dijispark panelinden kapatıldıysa yalnızca Sistem Yöneticisi girebilir
$state = app_state();
if (!$state['enabled'] && !in_array($r, ['login', 'logout'], true) && !(current_user()['is_admin'] ?? false)) {
    render_closed_page((string)$state['message']);
}

if ($r !== 'login') {
    $u = require_login();
    if ($u['must_change_password'] && !in_array($r, ['password', 'logout'], true)) {
        flash('info', 'Güvenliğiniz için lütfen ilk girişte şifrenizi değiştirin.');
        redirect('password');
    }
}

try {
    require APP_ROOT . '/app/pages/' . $r . '.php';
} catch (Throwable $e) {
    error_log('[gondak] ' . $e);
    if (cfg('debug')) throw $e;
    abort(500, 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.');
}
