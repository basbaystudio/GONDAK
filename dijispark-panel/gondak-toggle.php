<?php
/**
 * Dijispark admin paneli için GÖNDAK aç/kapa butonu.
 *
 * KURULUM
 * 1) Bu dosyayı Dijispark admin panelinizin klasörüne kopyalayın
 *    (GÖNDAK klasörüne DEĞİL, yalnızca sizin girebildiğiniz yönetim paneline).
 * 2) Aşağıdaki GONDAK_CONTROL_TOKEN değerini /gondak/config.php içindeki
 *    'control_token' ile aynı yapın (veya sunucu ortam değişkeni olarak tanımlayın).
 * 3) Panel sayfanızda butonun görünmesini istediğiniz yere ekleyin:
 *        <?php require __DIR__ . '/gondak-toggle.php'; ?>
 *    Bu dosyayı, admin oturum kontrolünüzden SONRA dahil edin.
 *
 * Gizli anahtar asla tarayıcıya gönderilmez; istek sunucudan sunucuya yapılır.
 */

if (!defined('GONDAK_CONTROL_URL'))   define('GONDAK_CONTROL_URL', 'https://dijispark.com/gondak/control.php');
if (!defined('GONDAK_CONTROL_TOKEN')) define('GONDAK_CONTROL_TOKEN', getenv('GONDAK_CONTROL_TOKEN') ?: 'BURAYA_CONTROL_TOKEN');

if (!function_exists('gondak_control')) {
    function gondak_control(string $action, string $message = ''): array
    {
        $ch = curl_init(GONDAK_CONTROL_URL);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 10,
            CURLOPT_HTTPHEADER     => ['Authorization: Bearer ' . GONDAK_CONTROL_TOKEN, 'Content-Type: application/json'],
            CURLOPT_POSTFIELDS     => json_encode(['action' => $action, 'message' => $message]),
        ]);
        $res = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        $data = json_decode((string)$res, true);
        return is_array($data) ? $data + ['http' => $code] : ['ok' => false, 'error' => 'Bağlantı hatası', 'http' => $code];
    }
}

if (session_status() !== PHP_SESSION_ACTIVE) session_start();
if (empty($_SESSION['gondak_csrf'])) $_SESSION['gondak_csrf'] = bin2hex(random_bytes(16));

$gondakNotice = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_POST['gondak_action'])) {
    if (hash_equals($_SESSION['gondak_csrf'], (string)($_POST['gondak_csrf'] ?? ''))) {
        $act = $_POST['gondak_action'] === 'enable' ? 'enable' : 'disable';
        $r = gondak_control($act, (string)($_POST['gondak_message'] ?? ''));
        $gondakNotice = !empty($r['ok']) ? ($act === 'enable' ? 'GÖNDAK paneli açıldı.' : 'GÖNDAK paneli kapatıldı.') : 'Hata: ' . ($r['error'] ?? 'bilinmiyor');
    }
}
$gondakState = gondak_control('status');
$gondakOn = !empty($gondakState['enabled']);
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
?>
<div style="font-family:Poppins,system-ui,sans-serif;border:1px solid #e5e3ee;border-radius:12px;padding:16px 18px;max-width:420px;background:#fff;color:#1D044D">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
    <div>
      <div style="font-weight:700">GÖNDAK Üye Paneli</div>
      <div style="font-size:13px;color:#6b6585">
        <?php if (empty($gondakState['ok'])): ?>
          <span style="color:#d32f1e">● Ulaşılamıyor (<?= $h($gondakState['error'] ?? '') ?>)</span>
        <?php else: ?>
          <span style="color:<?= $gondakOn ? '#1f7a3a' : '#d32f1e' ?>">● <?= $gondakOn ? 'Açık' : 'Kapalı' ?></span>
          <?= !empty($gondakState['changed_at']) ? ' · ' . $h(date('d.m.Y H:i', strtotime($gondakState['changed_at']))) : '' ?>
        <?php endif; ?>
      </div>
    </div>
    <form method="post" style="margin:0" onsubmit="return confirm('GÖNDAK paneli <?= $gondakOn ? 'kapatılsın' : 'açılsın' ?> mı?')">
      <input type="hidden" name="gondak_csrf" value="<?= $h($_SESSION['gondak_csrf']) ?>">
      <input type="hidden" name="gondak_action" value="<?= $gondakOn ? 'disable' : 'enable' ?>">
      <?php if ($gondakOn): ?><input type="hidden" name="gondak_message" value=""><?php endif; ?>
      <button style="border:0;border-radius:8px;padding:10px 16px;font-weight:600;cursor:pointer;color:#fff;background:<?= $gondakOn ? '#d32f1e' : '#E8682C' ?>">
        <?= $gondakOn ? 'Uygulamayı kapat' : 'Uygulamayı aç' ?>
      </button>
    </form>
  </div>
  <?php if ($gondakNotice): ?><div style="margin-top:10px;font-size:13px"><?= $h($gondakNotice) ?></div><?php endif; ?>
</div>
