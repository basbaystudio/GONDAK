<?php
if (!can_any('accounts.manage', 'roles.manage')) abort(403, 'Bu işlem için yetkiniz yok.');
$id = (int)get('id');
$m = row('SELECT * FROM members WHERE id = ?', [$id]);
if (!$m) abort(404, 'Üye bulunamadı.');
$me = current_user();
$isSelf = (int)$me['id'] === $id;
$targetIsAdmin = (bool)val('SELECT 1 FROM member_roles mr JOIN roles r ON r.id = mr.role_id WHERE mr.member_id = ? AND r.is_system = 1', [$id]);
// Yönetici hesabına yalnızca yöneticiler dokunabilir
if ($targetIsAdmin && !$me['is_admin']) abort(403, 'Sistem yöneticisi hesabını yalnızca yöneticiler düzenleyebilir.');

$newPassword = null;
$errors = [];
if (is_post()) {
    require_post_csrf();
    $action = post('action');

    if ($action === 'account' && can('accounts.manage')) {
        $username = mb_strtolower(trim((string)post('username')));
        if (!preg_match('/^[a-z0-9._-]{3,60}$/', $username)) $errors[] = 'Kullanıcı adı 3-60 karakter olmalı; yalnızca küçük harf, rakam, nokta, tire içerebilir.';
        elseif (val('SELECT id FROM members WHERE username = ? AND id <> ?', [$username, $id])) $errors[] = 'Bu kullanıcı adı kullanılıyor.';
        $enabled = post('login_enabled') ? 1 : 0;
        if ($isSelf && !$enabled) $errors[] = 'Kendi girişinizi kapatamazsınız.';
        if (!$errors) {
            q('UPDATE members SET username = ?, login_enabled = ?, updated_at = ? WHERE id = ?', [$username, $enabled, now(), $id]);
            if (!$m['password_hash']) {
                $newPassword = random_password();
                q('UPDATE members SET password_hash = ?, must_change_password = 1 WHERE id = ?', [password_hash($newPassword, PASSWORD_DEFAULT), $id]);
            }
            audit('account.update', 'member', $id, "kullanıcı: $username, giriş: " . ($enabled ? 'açık' : 'kapalı'));
            if (!$newPassword) { flash('success', 'Hesap bilgileri kaydedildi.'); redirect('member_account', ['id' => $id]); }
        }
    }

    if ($action === 'reset' && can('accounts.manage')) {
        if (!$m['username']) $errors[] = 'Önce kullanıcı adı tanımlayın.';
        else {
            $custom = (string)($_POST['password'] ?? '');
            if ($custom !== '' && ($pp = password_problem($custom))) $errors[] = $pp;
            if (!$errors) {
                $newPassword = $custom !== '' ? $custom : random_password();
                q('UPDATE members SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?', [password_hash($newPassword, PASSWORD_DEFAULT), now(), $id]);
                q('DELETE FROM login_attempts WHERE username = ?', [$m['username']]);
                audit('account.password_reset', 'member', $id);
            }
        }
    }

    if ($action === 'roles' && can('roles.manage')) {
        $ids = array_map('intval', (array)($_POST['roles'] ?? []));
        $valid = array_column(rows('SELECT id, is_system FROM roles'), 'is_system', 'id');
        $ids = array_values(array_filter($ids, fn($r) => isset($valid[$r])));
        $wantsAdmin = (bool)array_filter($ids, fn($r) => $valid[$r]);
        if ($wantsAdmin && !$me['is_admin']) $errors[] = 'Sistem Yöneticisi rolünü yalnızca yöneticiler atayabilir.';
        if ($isSelf && $me['is_admin'] && !$wantsAdmin) $errors[] = 'Kendi yönetici rolünüzü kaldıramazsınız.';
        if (!$errors) {
            q('DELETE FROM member_roles WHERE member_id = ?', [$id]);
            foreach ($ids as $r) insert('member_roles', ['member_id' => $id, 'role_id' => $r]);
            $names = $ids ? implode(', ', array_column(rows('SELECT name FROM roles WHERE id IN (' . implode(',', $ids) . ')'), 'name')) : '-';
            audit('account.roles', 'member', $id, $names);
            flash('success', 'Roller güncellendi.');
            redirect('member_account', ['id' => $id]);
        }
    }
    $m = row('SELECT * FROM members WHERE id = ?', [$id]);
}

$roles = rows('SELECT * FROM roles ORDER BY is_system DESC, name');
$mine = array_column(rows('SELECT role_id FROM member_roles WHERE member_id = ?', [$id]), 'role_id');
$suggest = $m['username'] ?: slug_username($m['first_name'], $m['last_name']);

render_header('Giriş & Roller', 'members');
?>
<div class="page-head">
  <h1><?= e($m['first_name'] . ' ' . $m['last_name']) ?> · Giriş & Roller</h1>
  <a class="btn btn-ghost" href="<?= e(url('member', ['id' => $id])) ?>">Üye kartına dön</a>
</div>
<?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>

<?php if ($newPassword): ?>
<div class="card credential">
  <h2>Giriş bilgileri</h2>
  <p>Bu bilgileri üyeye iletin. Şifre yalnızca şimdi gösterilir; ilk girişte değiştirmesi istenecek.</p>
  <dl class="kvs">
    <div class="kv"><dt>Adres</dt><dd><?= e((isset($_SERVER['HTTP_HOST']) ? 'https://' . $_SERVER['HTTP_HOST'] : '') . base() . '/') ?></dd></div>
    <div class="kv"><dt>Kullanıcı adı</dt><dd><code><?= e($m['username']) ?></code></dd></div>
    <div class="kv"><dt>Geçici şifre</dt><dd><code class="big"><?= e($newPassword) ?></code></dd></div>
  </dl>
  <button class="btn" data-copy="Kullanıcı adı: <?= e($m['username']) ?>&#10;Şifre: <?= e($newPassword) ?>">Kopyala</button>
</div>
<?php endif; ?>

<div class="grid-2">
<?php if (can('accounts.manage')): ?>
  <section class="card">
    <h2>Giriş hesabı</h2>
    <form method="post" class="form">
      <?= csrf_field() ?><input type="hidden" name="action" value="account">
      <label>Kullanıcı adı <input name="username" required value="<?= e($suggest) ?>" pattern="[a-z0-9._\-]{3,60}" autocapitalize="none"></label>
      <label class="check"><input type="checkbox" name="login_enabled" value="1"<?= checked($m['username'] ? $m['login_enabled'] : 1) ?>> Panele giriş yapabilir</label>
      <p class="muted small">Son giriş: <?= fmt_datetime($m['last_login_at']) ?></p>
      <button class="btn btn-primary"><?= $m['username'] ? 'Kaydet' : 'Hesap oluştur' ?></button>
    </form>
    <?php if ($m['username']): ?>
    <hr>
    <h3>Şifre sıfırla</h3>
    <form method="post" class="form" data-confirm="Şifre sıfırlansın mı?">
      <?= csrf_field() ?><input type="hidden" name="action" value="reset">
      <label>Yeni şifre (boş bırakılırsa otomatik üretilir) <input type="text" name="password" autocomplete="off" minlength="8"></label>
      <button class="btn">Şifreyi sıfırla</button>
    </form>
    <?php endif; ?>
  </section>
<?php endif; ?>

<?php if (can('roles.manage')): ?>
  <section class="card">
    <h2>Roller</h2>
    <p class="muted small">Rol atanmamış üyeler yalnızca ana sayfa istatistiklerini ve kendi profillerini görür.</p>
    <form method="post" class="form">
      <?= csrf_field() ?><input type="hidden" name="action" value="roles">
      <?php foreach ($roles as $r): if ($r['is_system'] && !$me['is_admin']) continue; ?>
        <label class="check role-check"><input type="checkbox" name="roles[]" value="<?= $r['id'] ?>"<?= checked(in_array($r['id'], $mine)) ?>>
          <span><strong><?= e($r['name']) ?></strong><br><span class="muted small"><?= e($r['description']) ?></span></span></label>
      <?php endforeach; ?>
      <button class="btn btn-primary">Rolleri kaydet</button>
    </form>
  </section>
<?php endif; ?>
</div>
<?php render_footer();
