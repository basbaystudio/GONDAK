<?php
require_perm('notify.send');
$roles = rows('SELECT id, name FROM roles ORDER BY name');
$errors = [];
if (is_post()) {
    require_post_csrf();
    $title = mb_substr((string)post('title'), 0, 120);
    $body = mb_substr((string)post('body'), 0, 500);
    $target = (string)post('target');
    $link = post('link') === 'calendar' ? url('calendar') : url();
    if ($title === '' || $body === '') $errors[] = 'Başlık ve mesaj zorunludur.';
    $base = "SELECT id FROM members WHERE login_enabled = 1";
    [$sql, $label, $params] = match (true) {
        $target === 'all'         => [$base, 'Tüm hesaplar', []],
        $target === 'operational' => [$base . " AND status = 'aktif' AND is_operational = 1", 'Operasyonel üyeler', []],
        str_starts_with($target, 'role:') => [$base . ' AND id IN (SELECT member_id FROM member_roles WHERE role_id = ?)',
            'Rol: ' . (val('SELECT name FROM roles WHERE id = ?', [(int)substr($target, 5)]) ?? '?'), [(int)substr($target, 5)]],
        default                   => [$base . " AND status = 'aktif'", 'Aktif üyeler', []],
    };
    if (!$errors) {
        $ids = array_column(rows($sql, $params), 'id');
        [$ok, $fail] = push_to_members($ids, $title, $body, $link);
        insert('notifications', ['title' => $title, 'body' => $body, 'link' => $link, 'target' => $label, 'recipients' => count($ids),
            'sent_ok' => $ok, 'sent_fail' => $fail, 'created_by' => current_user()['id'], 'created_at' => now()]);
        audit('notify.send', 'notification', null, "$label: $title");
        flash($ok ? 'success' : 'info', "Bildirim $ok cihaza ulaştırıldı" . ($fail ? ", $fail cihaza ulaşılamadı" : '') . '.');
        redirect('notify');
    }
}

$subCount = (int)val('SELECT COUNT(DISTINCT member_id) FROM push_subscriptions');
$activeCount = (int)val("SELECT COUNT(*) FROM members WHERE status = 'aktif' AND login_enabled = 1 AND system_account = 0");
$history = rows('SELECT n.*, m.first_name, m.last_name FROM notifications n LEFT JOIN members m ON m.id = n.created_by ORDER BY n.id DESC LIMIT 30');
$noSub = rows("SELECT id, first_name, last_name FROM members WHERE status = 'aktif' AND login_enabled = 1 AND system_account = 0
    AND id NOT IN (SELECT member_id FROM push_subscriptions) ORDER BY first_name LIMIT 100");

render_header('Bildirim Gönder', 'notify');
?>
<div class="page-head"><div><h1>Anlık Bildirim</h1>
  <p class="muted"><?= $subCount ?> üye bildirimleri açmış · <?= $activeCount ?> aktif hesap</p></div></div>
<?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>

<div class="grid-2">
<section class="card">
  <h2>Yeni bildirim</h2>
  <form method="post" class="form" data-confirm="Bildirim seçilen üyelerin telefonlarına gönderilecek. Onaylıyor musunuz?">
    <?= csrf_field() ?>
    <label>Başlık <input name="title" required maxlength="120" placeholder="örn. Acil toplanma"></label>
    <label>Mesaj <textarea name="body" required maxlength="500" rows="3" placeholder="Kısa ve net bir mesaj yazın"></textarea></label>
    <label>Alıcılar <select name="target">
      <option value="active">Aktif üyeler</option>
      <option value="operational">Operasyonel üyeler</option>
      <option value="all">Tüm hesaplar (pasif dahil)</option>
      <?php foreach ($roles as $r): ?><option value="role:<?= $r['id'] ?>">Rol: <?= e($r['name']) ?></option><?php endforeach; ?>
    </select></label>
    <label>Tıklayınca açılsın <select name="link"><option value="home">Ana sayfa</option><option value="calendar">Etkinlik takvimi</option></select></label>
    <button class="btn btn-primary">Gönder</button>
  </form>
  <p class="muted small">Bildirimler, uygulamayı ana ekrana ekleyip bildirim izni veren üyelerin cihazlarına ulaşır.</p>
</section>

<section class="card">
  <h2>Bildirimleri açmamış aktif üyeler <span class="count"><?= count($noSub) ?></span></h2>
  <?php if (!$noSub): ?><p class="muted">Tüm aktif üyeler bildirimleri açmış.</p><?php else: ?>
  <p class="tags"><?php foreach ($noSub as $m): ?><span class="chip"><?= e($m['first_name'] . ' ' . $m['last_name']) ?></span><?php endforeach; ?></p>
  <?php endif; ?>
</section>
</div>

<section class="card">
  <h2>Gönderim geçmişi</h2>
  <?php if (!$history): ?><p class="muted">Henüz bildirim gönderilmedi.</p><?php else: ?>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Tarih</th><th>Bildirim</th><th>Alıcı</th><th>Ulaşan</th><th>Gönderen</th></tr></thead>
    <tbody><?php foreach ($history as $n): ?>
      <tr><td class="nowrap"><?= fmt_datetime($n['created_at']) ?></td>
        <td><strong><?= e($n['title']) ?></strong><br><span class="muted small"><?= e($n['body']) ?></span></td>
        <td><?= e($n['target']) ?></td><td><?= (int)$n['sent_ok'] ?><?= $n['sent_fail'] ? ' <span class="muted small">(' . (int)$n['sent_fail'] . ' hata)</span>' : '' ?></td>
        <td><?= e(trim(($n['first_name'] ?? '') . ' ' . ($n['last_name'] ?? ''))) ?></td></tr>
    <?php endforeach; ?></tbody></table></div>
  <?php endif; ?>
</section>
<?php render_footer();
