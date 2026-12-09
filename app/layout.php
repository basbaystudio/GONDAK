<?php
declare(strict_types=1);

function nav_items(): array
{
    $items = [
        ['dashboard', 'Ana Sayfa', 'home', true],
        ['profile', 'Profilim', 'user', true],
        ['calendar', 'Etkinlik Takvimi', 'calendar', true],
        ['members', 'Üyeler', 'users', can('members.view')],
        ['attendance', 'Yoklama', 'check', can('attendance.manage')],
        ['trainings', 'Eğitimler', 'book', can('trainings.manage')],
        ['agreements', 'Sözleşmeler', 'file', can('documents.manage')],
        ['roles', 'Roller & Yetkiler', 'shield', can('roles.manage')],
        ['notify', 'Bildirim Gönder', 'bell', can('notify.send')],
        ['audit', 'İşlem Kayıtları', 'list', can('audit.view')],
        ['system', 'Sistem', 'power', current_user()['is_admin'] ?? false],
    ];
    return array_values(array_filter($items, fn($i) => $i[3]));
}

function icon(string $name): string
{
    $p = [
        'home'   => '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
        'user'   => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
        'users'  => '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.8 0 5 1.6 5 4.5"/>',
        'check'  => '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
        'book'   => '<path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4z"/><path d="M20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z"/>',
        'file'   => '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/><path d="M9 13h8M9 17h6"/>',
        'shield' => '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
        'list'   => '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
        'logout' => '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
        'calendar' => '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
        'bell'   => '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
        'power'  => '<path d="M12 2v10"/><path d="M5.6 6.6a8 8 0 1012.8 0"/>',
        'menu'   => '<path d="M3 6h18M3 12h18M3 18h18"/>',
    ];
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ($p[$name] ?? '') . '</svg>';
}

function head_tags(string $title): void
{
    ?>
<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($title) ?> · GÖNDAK Üye Paneli</title>
<meta name="theme-color" content="#111111">
<meta name="csrf" content="<?= e(csrf_token()) ?>">
<?php if (current_user()): ?><meta name="vapid" content="<?= e(vapid_keys()['public'] ?? '') ?>"><meta name="push-endpoint" content="<?= e(url('push')) ?>"><?php endif; ?>
<meta name="robots" content="noindex, nofollow">
<link rel="manifest" href="<?= e(base()) ?>/manifest.webmanifest">
<link rel="icon" type="image/png" href="<?= e(asset('icons/favicon-32.png')) ?>">
<link rel="apple-touch-icon" href="<?= e(asset('icons/apple-touch-icon.png')) ?>">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="GÖNDAK">
<link rel="stylesheet" href="<?= e(asset('css/app.css')) ?>">
<script src="<?= e(asset('js/app.js')) ?>" defer data-base="<?= e(base()) ?>"></script>
</head>
<?php
}

function volunteer_credit(bool $dark = true): string
{
    return '<a class="credit" href="https://dijispark.com" target="_blank" rel="noopener" title="dijispark.com">'
        . '<img src="' . e(asset('icons/' . ($dark ? 'dijispark-dark.png' : 'dijispark.png'))) . '" alt="Dijispark" width="55" height="14">'
        . '<span>gönüllü projesidir</span></a>';
}

function site_footer(): string
{
    return '<footer class="site-foot"><div class="sf-inner">'
        . '<div class="sf-org"><img src="' . e(asset('icons/logo-96.png')) . '" alt="" width="28" height="28">'
        . '<span><strong>GÖNDAK</strong> · Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği · 1999</span></div>'
        . '<div class="sf-meta"><span class="sf-emerg">Acil: <a href="tel:112">112</a></span>' . volunteer_credit() . '</div>'
        . '</div></footer>';
}

function render_header(string $title, string $active = ''): void
{
    $u = current_user();
    head_tags($title);
    echo '<body>';
    if (!$u) {
        echo '<main class="auth-wrap">';
        return;
    }
    ?>
<header class="topbar">
  <div class="topbar-inner">
  <button class="icon-btn only-mobile" data-toggle-nav aria-label="Menü"><?= icon('menu') ?></button>
  <a class="brand" href="<?= e(url()) ?>">
    <img src="<?= e(asset('icons/logo-96.png')) ?>" alt="" width="36" height="36">
    <span><strong>GÖNDAK</strong><small>Arama Kurtarma · Üye Paneli</small></span>
  </a>
  <div class="topbar-user">
    <a class="topbar-me hide-mobile" href="<?= e(url('profile')) ?>"><?= avatar($u, 'avatar-sm') ?><span><?= e($u['first_name'] . ' ' . $u['last_name']) ?><small><?= e($u['roles'][0]['name'] ?? 'Üye') ?></small></span></a>
    <span class="hide-mobile topbar-sep"></span>
    <form method="post" action="<?= e(url('logout')) ?>"><?= csrf_field() ?><button class="icon-btn" title="Çıkış yap" aria-label="Çıkış yap"><?= icon('logout') ?></button></form>
  </div>
  </div>
  <div class="hazard" aria-hidden="true"></div>
</header>
<div id="push-banner" class="push-banner" hidden>
  <span><?= icon('bell') ?> Duyuru ve etkinliklerden anında haberdar olmak için bildirimleri açın.</span>
  <span class="actions"><button class="btn btn-sm btn-primary" data-push-enable>Bildirimleri aç</button><button class="btn btn-sm btn-ghost" data-push-dismiss>Daha sonra</button></span>
</div>
<div class="shell">
<nav class="sidebar" id="sidebar">
  <?php foreach (nav_items() as [$r, $label, $ic]): ?>
    <a href="<?= e(url($r)) ?>" class="<?= $active === $r ? 'active' : '' ?>"><?= icon($ic) ?><span><?= e($label) ?></span></a>
  <?php endforeach; ?>
  <div class="sidebar-foot">
    <?php foreach ($u['roles'] as $r): ?><span class="chip"><?= e($r['name']) ?></span><?php endforeach; ?>
  </div>
</nav>
<main class="content">
<?php
    foreach (take_flashes() as [$type, $msg]) {
        echo '<div class="alert alert-' . e($type) . '">' . e($msg) . '</div>';
    }
}

function render_footer(): void
{
    echo current_user() ? '</main></div>' : '</main>';
    echo site_footer();
    echo '</body></html>';
}

/** Üye fotoğrafı ya da baş harfleri */
function avatar(array $m, string $cls = ''): string
{
    if (!empty($m['photo'])) {
        return '<img class="avatar ' . $cls . '" src="' . e(url('photo', ['id' => $m['id'], 'v' => substr(md5($m['photo']), 0, 6)])) . '" alt="" loading="lazy">';
    }
    $ini = mb_strtoupper(mb_substr($m['first_name'] ?? '?', 0, 1) . mb_substr($m['last_name'] ?? '', 0, 1));
    return '<span class="avatar avatar-ini ' . $cls . '">' . e($ini) . '</span>';
}
