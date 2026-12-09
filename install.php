<?php
/**
 * GÖNDAK Üye Paneli - Kurulum sihirbazı
 * İlk çalıştırmada: config.php oluşturur, tabloları kurar, varsayılan rolleri ve admin hesabını açar.
 * Kurulum bittikten sonra kendini kilitler (storage/installed.lock).
 */
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';

$lock = APP_ROOT . '/storage/installed.lock';
if (is_file($lock)) {
    http_response_code(403);
    exit('Kurulum zaten tamamlanmış. Yeniden kurmak için storage/installed.lock dosyasını silin.');
}

$errors = [];
$done = null;
$hasConfig = is_file(APP_ROOT . '/config.php');

if (is_post()) {
    require_post_csrf();
    try {
        if (!$hasConfig) {
            $driver = post('driver') === 'sqlite' ? 'sqlite' : 'mysql';
            $cfg = require APP_ROOT . '/config.sample.php';
            $cfg['base_url'] = '/' . trim((string)post('base_url', '/gondak'), '/');
            if ($cfg['base_url'] === '/') $cfg['base_url'] = '';
            $cfg['db'] = [
                'driver' => $driver, 'host' => post('db_host', 'localhost'), 'port' => (int)post('db_port', '3306'),
                'name' => post('db_name'), 'user' => post('db_user'), 'pass' => (string)($_POST['db_pass'] ?? ''),
                'sqlite_path' => APP_ROOT . '/storage/gondak.sqlite',
            ];
            $cfg['app_key'] = base64_encode(random_bytes(32));
            $cfg['control_token'] = bin2hex(random_bytes(32));
            $cfg['storage_path'] = APP_ROOT . '/storage';
            $GLOBALS['CONFIG'] = $cfg;
            db(); // bağlantıyı test et
            $php = "<?php\n// install.php tarafından " . date('Y-m-d H:i') . " tarihinde oluşturuldu.\n// app_key KAYBOLURSA şifreli veriler (TC, sağlık) okunamaz: bu dosyanın yedeğini güvenli bir yerde saklayın.\n"
                . "return " . var_export($cfg, true) . ";\n";
            $php = str_replace("'" . APP_ROOT, "__DIR__ . '", $php);
            if (file_put_contents(APP_ROOT . '/config.php', $php) === false) throw new RuntimeException('config.php yazılamadı. Klasör izinlerini kontrol edin.');
            chmod(APP_ROOT . '/config.php', 0640);
        }

        $username = mb_strtolower(trim((string)post('admin_user', 'admin')));
        $password = (string)($_POST['admin_pass'] ?? '');
        if (!preg_match('/^[a-z0-9._-]{3,60}$/', $username)) throw new RuntimeException('Admin kullanıcı adı geçersiz.');
        if ($p = password_problem($password)) throw new RuntimeException($p);

        foreach (schema_sql(db_driver()) as $sql) {
            try { db()->exec($sql); } catch (PDOException $e) {
                if (!str_contains($e->getMessage(), 'Duplicate key name') && !str_contains($e->getMessage(), 'already exists')) throw $e;
            }
        }

        if (!(int)val('SELECT COUNT(*) FROM roles')) {
            foreach (default_roles() as [$name, $desc, $perms, $sys]) {
                insert('roles', ['name' => $name, 'description' => $desc, 'permissions' => json_encode($perms), 'is_system' => $sys]);
            }
        }
        if (!(int)val('SELECT COUNT(*) FROM trainings')) {
            foreach ([
                ['Temel Arama Kurtarma', 'Arama Kurtarma', null], ['Enkaz Arama Kurtarma', 'Arama Kurtarma', null],
                ['Halat Teknikleri', 'Teknik Kurtarma', null], ['Su Üstü Kurtarma', 'Teknik Kurtarma', null],
                ['Temel İlk Yardım', 'Sağlık', 36], ['Afet Bilinci', 'Genel', null], ['Telsiz Haberleşme', 'Haberleşme', null],
                ['Yangın Eğitimi', 'Genel', null], ['KBRN Farkındalık', 'Genel', null], ['Doğa Arama Kurtarma', 'Arama Kurtarma', null],
            ] as [$n, $c, $v]) insert('trainings', ['name' => $n, 'category' => $c, 'validity_months' => $v, 'is_active' => 1]);
        }
        if (!(int)val('SELECT COUNT(*) FROM agreements')) {
            foreach ([['Gönüllü Üyelik Sözleşmesi', 'sozlesme'], ['Sorumluluk Feragatnamesi', 'feragatname'], ['KVKK Aydınlatma ve Açık Rıza Metni', 'sozlesme']] as [$t, $k]) {
                insert('agreements', ['title' => $t, 'kind' => $k, 'version' => '1', 'is_required' => 1, 'is_active' => 1, 'created_at' => now()]);
            }
        }
        if (val('SELECT id FROM members WHERE username = ?', [$username])) throw new RuntimeException('Bu kullanıcı adı zaten var.');
        $adminId = insert('members', [
            'first_name' => 'Sistem', 'last_name' => 'Yöneticisi', 'status' => 'aktif', 'system_account' => 1,
            'username' => $username, 'password_hash' => password_hash($password, PASSWORD_DEFAULT), 'login_enabled' => 1,
            'must_change_password' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);
        insert('member_roles', ['member_id' => $adminId, 'role_id' => (int)val('SELECT id FROM roles WHERE is_system = 1 LIMIT 1')]);

        storage_dir('documents'); storage_dir('photos'); storage_dir('keys');
        vapid_keys();
        set_app_state(true, 'kurulum');
        file_put_contents($lock, date('c'));
        $done = ['user' => $username, 'token' => cfg('control_token')];
    } catch (Throwable $e) {
        if (!$hasConfig && is_file(APP_ROOT . '/config.php') && empty($done)) @unlink(APP_ROOT . '/config.php');
        $errors[] = $e->getMessage();
    }
}

head_tags('Kurulum');
?>
<body><main class="auth-wrap"><div class="auth-card wide">
  <img class="auth-logo" src="assets/icons/logo-192.png" alt="" width="96" height="96">
  <h1>GÖNDAK Üye Paneli · Kurulum</h1>
  <?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>
  <?php if ($done): ?>
    <div class="alert alert-success">Kurulum tamamlandı.</div>
    <p>Admin kullanıcı adı: <code><?= e($done['user']) ?></code></p>
    <p>Dijispark paneli için kontrol anahtarı (config.php içinde de duruyor):<br><code class="wrap"><?= e($done['token']) ?></code></p>
    <p class="muted small">Önemli: <code>config.php</code> dosyasını güvenli bir yere yedekleyin. İçindeki <code>app_key</code> kaybolursa TC ve sağlık bilgileri okunamaz.</p>
    <a class="btn btn-primary" href="./">Panele git</a>
  <?php else: ?>
  <form method="post" class="form">
    <?= csrf_field() ?>
    <?php if (!$hasConfig): ?>
      <fieldset><legend>Genel</legend>
        <label>Yayın klasörü <input name="base_url" value="/gondak"><small class="muted">https://dijispark.com<b>/gondak</b></small></label>
      </fieldset>
      <fieldset><legend>Veritabanı</legend>
        <label>Tür <select name="driver"><option value="mysql">MySQL / MariaDB (önerilen)</option><option value="sqlite">SQLite (deneme)</option></select></label>
        <label>Sunucu <input name="db_host" value="localhost"></label>
        <label>Port <input name="db_port" value="3306"></label>
        <label>Veritabanı adı <input name="db_name"></label>
        <label>Kullanıcı <input name="db_user" autocomplete="off"></label>
        <label>Şifre <input type="password" name="db_pass" autocomplete="new-password"></label>
      </fieldset>
    <?php else: ?>
      <p class="muted">config.php bulundu; veritabanı ayarları oradan okunacak.</p>
    <?php endif; ?>
    <fieldset><legend>Sistem Yöneticisi (admin) hesabı</legend>
      <label>Kullanıcı adı <input name="admin_user" value="admin" required></label>
      <label>Şifre <input type="password" name="admin_pass" required minlength="8" autocomplete="new-password"><small class="muted">En az 8 karakter, harf ve rakam.</small></label>
    </fieldset>
    <button class="btn btn-primary btn-block">Kur</button>
  </form>
  <?php endif; ?>
</div></main></body></html>
