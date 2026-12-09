<?php
if (current_user()) redirect('dashboard');

$error = '';
if (is_post()) {
    require_post_csrf();
    [$ok, $error] = attempt_login((string)post('username'), (string)($_POST['password'] ?? ''));
    if ($ok) {
        $to = $_SESSION['after_login'] ?? '';
        unset($_SESSION['after_login']);
        if (is_string($to) && str_starts_with($to, base() . '/') && !str_contains($to, '//')) {
            header('Location: ' . $to);
            exit;
        }
        redirect('dashboard');
    }
}
render_header('Giriş');
?>
<div class="auth-card">
  <img class="auth-logo" src="<?= e(asset('icons/logo-192.png')) ?>" alt="GÖNDAK logosu" width="120" height="120">
  <h1>GÖNDAK Üye Paneli</h1>
  <p class="muted">Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği</p>
  <?php if ($error): ?><div class="alert alert-error"><?= e($error) ?></div><?php endif; ?>
  <form method="post" action="<?= e(url('login')) ?>" class="form">
    <?= csrf_field() ?>
    <label>Kullanıcı adı
      <input name="username" autocomplete="username" autocapitalize="none" required value="<?= e(post('username')) ?>">
    </label>
    <label>Şifre
      <input type="password" name="password" autocomplete="current-password" required>
    </label>
    <button class="btn btn-primary btn-block">Giriş yap</button>
  </form>
  <p class="muted small">Giriş bilgilerinizi Eğitim Birimi'nden alabilirsiniz.</p>
</div>
<?php render_footer();
