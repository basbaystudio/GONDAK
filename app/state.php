<?php
declare(strict_types=1);

/** Uygulama açık/kapalı durumu (veritabanından bağımsız, dosyada tutulur) */
function app_state(): array
{
    $f = rtrim((string)cfg('storage_path'), '/') . '/app_state.json';
    $s = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
    return is_array($s) ? $s + ['enabled' => true, 'message' => ''] : ['enabled' => true, 'message' => '', 'changed_at' => null, 'changed_by' => null];
}

function set_app_state(bool $enabled, string $by, string $message = ''): array
{
    $s = ['enabled' => $enabled, 'message' => mb_substr($message, 0, 300), 'changed_at' => date('c'), 'changed_by' => mb_substr($by, 0, 80)];
    $dir = rtrim((string)cfg('storage_path'), '/');
    if (!is_dir($dir)) mkdir($dir, 0750, true);
    file_put_contents($dir . '/app_state.json', json_encode($s, JSON_UNESCAPED_UNICODE), LOCK_EX);
    return $s;
}

function render_closed_page(string $message): void
{
    http_response_code(503);
    header('Retry-After: 3600');
    render_header('Geçici olarak kapalı');
    ?>
<div class="auth-card closed-card">
  <img class="auth-logo" src="<?= e(asset('icons/logo-192.png')) ?>" alt="GÖNDAK logosu" width="120" height="120">
  <h1>Panel geçici olarak kapalı</h1>
  <p><?= e($message !== '' ? $message : 'Üye paneli bakım nedeniyle kısa bir süre için kullanıma kapatıldı. Lütfen daha sonra tekrar deneyin.') ?></p>
  <p class="muted small">Acil durumlarda dernek yetkilileriyle telefonla iletişime geçin.</p>
  <?php if (current_user()): ?>
    <form method="post" action="<?= e(url('logout')) ?>"><?= csrf_field() ?><button class="btn btn-ghost">Çıkış yap</button></form>
  <?php else: ?>
    <a class="btn btn-ghost" href="<?= e(url('login')) ?>">Yönetici girişi</a>
  <?php endif; ?>
</div>
<?php
    render_footer();
    exit;
}
