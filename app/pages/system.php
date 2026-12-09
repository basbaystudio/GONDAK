<?php
if (!(current_user()['is_admin'] ?? false)) abort(403, 'Bu sayfa yalnızca Sistem Yöneticisi içindir.');
if (is_post()) {
    require_post_csrf();
    $on = post('enabled') === '1';
    set_app_state($on, current_user()['username'] . ' (panel)', (string)post('message'));
    audit($on ? 'system.enable' : 'system.disable', 'system', null, (string)post('message'));
    flash('success', $on ? 'Uygulama kullanıma açıldı.' : 'Uygulama kapatıldı. Yalnızca Sistem Yöneticisi girebilir.');
    redirect('system');
}
$st = app_state();
$host = $_SERVER['HTTP_HOST'] ?? 'dijispark.com';
$controlUrl = 'https://' . $host . base() . '/control.php';
$counts = row('SELECT (SELECT COUNT(*) FROM members WHERE system_account = 0) AS m, (SELECT COUNT(*) FROM documents) AS d, (SELECT COUNT(DISTINCT member_id) FROM push_subscriptions) AS p');
render_header('Sistem', 'system');
?>
<div class="page-head"><div><h1>Sistem</h1><p class="muted">Yalnızca Sistem Yöneticisi görür.</p></div></div>
<div class="grid-2">
<section class="card">
  <h2>Uygulama durumu</h2>
  <p class="status-line"><span class="dot <?= $st['enabled'] ? 'on' : 'off' ?>"></span>
    <strong><?= $st['enabled'] ? 'AÇIK — üyeler giriş yapabilir' : 'KAPALI — yalnızca yönetici girebilir' ?></strong></p>
  <?php if (!empty($st['changed_at'])): ?><p class="muted small">Son değişiklik: <?= fmt_datetime($st['changed_at']) ?> · <?= e($st['changed_by']) ?></p><?php endif; ?>
  <form method="post" class="form" data-confirm="Uygulama durumu değiştirilsin mi?">
    <?= csrf_field() ?>
    <input type="hidden" name="enabled" value="<?= $st['enabled'] ? '0' : '1' ?>">
    <?php if ($st['enabled']): ?><label>Kapalıyken gösterilecek mesaj (isteğe bağlı) <input name="message" maxlength="300" placeholder="Bakım çalışması nedeniyle…"></label><?php endif; ?>
    <button class="btn <?= $st['enabled'] ? 'btn-danger' : 'btn-primary' ?>"><?= $st['enabled'] ? 'Uygulamayı kapat' : 'Uygulamayı aç' ?></button>
  </form>
</section>
<section class="card">
  <h2>Özet</h2>
  <?php if (str_starts_with(realpath((string)cfg('storage_path')) ?: '', APP_ROOT)): ?>
    <div class="alert alert-info small">Belgeler web klasörünün içinde (<code>storage/</code>) duruyor. Apache'de .htaccess ile korunur; mümkünse <code>config.php</code> içindeki <code>storage_path</code> değerini web kökü dışına taşıyın.</div>
  <?php endif; ?>
  <dl class="kvs">
    <div class="kv"><dt>Üye kaydı</dt><dd><?= (int)$counts['m'] ?></dd></div>
    <div class="kv"><dt>Belge</dt><dd><?= (int)$counts['d'] ?></dd></div>
    <div class="kv"><dt>Bildirim açık üye</dt><dd><?= (int)$counts['p'] ?></dd></div>
    <div class="kv"><dt>Sürüm</dt><dd><?= APP_VERSION ?> · PHP <?= PHP_VERSION ?> · <?= db_driver() ?></dd></div>
  </dl>
</section>
</div>
<section class="card">
  <h2>Dijispark admin paneli bağlantısı</h2>
  <p>Dijispark admin panelinizdeki aç/kapa butonu aşağıdaki adrese <strong>sunucu tarafından</strong> istek gönderir. Gizli anahtar <code>config.php</code> içindeki <code>control_token</code> değeridir; tarayıcıya / JavaScript'e koymayın.</p>
  <dl class="kvs"><div class="kv"><dt>Uç nokta</dt><dd><code><?= e($controlUrl) ?></code></dd></div>
    <div class="kv"><dt>Anahtar</dt><dd><?= cfg('control_token') ? '<span class="badge badge-green">Tanımlı</span>' : '<span class="badge badge-red">Tanımlı değil — config.php içine control_token ekleyin</span>' ?></dd></div></dl>
  <p class="muted small">Ayrıntılı kurulum ve hazır buton kodu: <code>dijispark-panel/</code> klasörü ve README.</p>
</section>
<?php render_footer();
