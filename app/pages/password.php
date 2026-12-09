<?php
$u = current_user();
$errors = [];
if (is_post()) {
    require_post_csrf();
    $cur = (string)($_POST['current'] ?? '');
    $new = (string)($_POST['new'] ?? '');
    $rep = (string)($_POST['repeat'] ?? '');
    $hash = val('SELECT password_hash FROM members WHERE id = ?', [$u['id']]);
    if (!password_verify($cur, (string)$hash)) $errors[] = 'Mevcut şifre hatalı.';
    if ($p = password_problem($new)) $errors[] = $p;
    if ($new !== $rep) $errors[] = 'Yeni şifreler eşleşmiyor.';
    if ($new === $cur) $errors[] = 'Yeni şifre eskisiyle aynı olamaz.';
    if (!$errors) {
        q('UPDATE members SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), now(), $u['id']]);
        session_regenerate_id(true);
        audit('password.change', 'member', (int)$u['id']);
        flash('success', 'Şifreniz güncellendi.');
        redirect('dashboard');
    }
}
render_header('Şifre Değiştir', 'profile');
?>
<div class="page-head"><h1>Şifre Değiştir</h1></div>
<div class="card narrow">
  <?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>
  <form method="post" class="form">
    <?= csrf_field() ?>
    <label>Mevcut şifre <input type="password" name="current" autocomplete="current-password" required></label>
    <label>Yeni şifre <input type="password" name="new" autocomplete="new-password" minlength="8" required>
      <small class="muted">En az 8 karakter, harf ve rakam içermeli.</small></label>
    <label>Yeni şifre (tekrar) <input type="password" name="repeat" autocomplete="new-password" required></label>
    <button class="btn btn-primary">Kaydet</button>
  </form>
</div>
<?php render_footer();
