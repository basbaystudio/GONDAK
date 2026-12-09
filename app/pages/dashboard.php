<?php
$u = current_user();
$stats = row("SELECT
    COUNT(*) AS total,
    SUM(CASE WHEN status = 'aktif' THEN 1 ELSE 0 END) AS active,
    SUM(CASE WHEN status = 'pasif' THEN 1 ELSE 0 END) AS passive,
    SUM(CASE WHEN status = 'aktif' AND is_operational = 1 THEN 1 ELSE 0 END) AS operational,
    SUM(CASE WHEN afad_accredited = 1 THEN 1 ELSE 0 END) AS afad,
    SUM(CASE WHEN first_aid = 1 THEN 1 ELSE 0 END) AS first_aid,
    SUM(CASE WHEN radio = 1 THEN 1 ELSE 0 END) AS radio
  FROM members WHERE system_account = 0");
$stats = array_map('intval', $stats);
$trainingCount = (int)val('SELECT COUNT(*) FROM member_trainings');

$warnDays = (int)cfg('expiry_warning_days', 60);
$limit = date('Y-m-d', strtotime("+$warnDays days"));

// Kişinin kendi yaklaşan süre sonları
$mine = [];
$me = row('SELECT * FROM members WHERE id = ?', [$u['id']]);
$isSys = (int)$me['system_account'] === 1;
foreach ([['afad_expiry', 'AFAD akreditasyonu'], ['first_aid_expiry', 'İlk yardım belgesi'], ['radio_expiry', 'Telsiz belgesi']] as [$col, $label]) {
    if ($me[$col] && $me[$col] <= $limit) $mine[] = [$label, $me[$col]];
}
foreach (rows('SELECT t.name, mt.expiry_date FROM member_trainings mt JOIN trainings t ON t.id = mt.training_id WHERE mt.member_id = ? AND mt.expiry_date IS NOT NULL AND mt.expiry_date <= ?', [$u['id'], $limit]) as $t) {
    $mine[] = [$t['name'], $t['expiry_date']];
}

render_header('Ana Sayfa', 'dashboard');
?>
<div class="page-head">
  <div>
    <h1><?= $isSys ? 'Yönetim paneli' : 'Merhaba, ' . e($u['first_name']) ?></h1>
    <p class="muted">GÖNDAK üye durumu · <?= fmt_date(today()) ?></p>
  </div>
</div>

<section class="stats">
  <div class="stat"><span class="stat-num"><?= $stats['total'] ?></span><span class="stat-label">Toplam üye</span></div>
  <div class="stat stat-green"><span class="stat-num"><?= $stats['active'] ?></span><span class="stat-label">Aktif</span></div>
  <div class="stat stat-gray"><span class="stat-num"><?= $stats['passive'] ?></span><span class="stat-label">Pasif</span></div>
  <div class="stat stat-yellow"><span class="stat-num"><?= $stats['operational'] ?></span><span class="stat-label">Operasyonel</span></div>
  <div class="stat"><span class="stat-num"><?= $stats['afad'] ?></span><span class="stat-label">AFAD akrediteli</span></div>
  <div class="stat"><span class="stat-num"><?= $stats['first_aid'] ?></span><span class="stat-label">İlk yardım lisanslı</span></div>
  <div class="stat"><span class="stat-num"><?= $stats['radio'] ?></span><span class="stat-label">Telsiz lisanslı</span></div>
  <div class="stat"><span class="stat-num"><?= $trainingCount ?></span><span class="stat-label">Tamamlanan eğitim</span></div>
</section>

<?php if ($mine): ?>
<section class="card">
  <h2>Sizin için hatırlatmalar</h2>
  <ul class="list">
    <?php foreach ($mine as [$label, $d]): ?>
      <li><span><?= e($label) ?> · <?= fmt_date($d) ?></span><?= expiry_badge($d) ?></li>
    <?php endforeach; ?>
  </ul>
</section>
<?php endif; ?>

<?php if (can('members.view')):
    $exp = rows("SELECT id, first_name, last_name, 'AFAD akreditasyonu' AS what, afad_expiry AS d FROM members WHERE system_account = 0 AND status='aktif' AND afad_expiry IS NOT NULL AND afad_expiry <= ?
        UNION ALL SELECT id, first_name, last_name, 'İlk yardım belgesi', first_aid_expiry FROM members WHERE system_account = 0 AND status='aktif' AND first_aid_expiry IS NOT NULL AND first_aid_expiry <= ?
        UNION ALL SELECT id, first_name, last_name, 'Telsiz belgesi', radio_expiry FROM members WHERE system_account = 0 AND status='aktif' AND radio_expiry IS NOT NULL AND radio_expiry <= ?
        UNION ALL SELECT m.id, m.first_name, m.last_name, t.name, mt.expiry_date FROM member_trainings mt JOIN members m ON m.id = mt.member_id JOIN trainings t ON t.id = mt.training_id
            WHERE m.system_account = 0 AND m.status='aktif' AND mt.expiry_date IS NOT NULL AND mt.expiry_date <= ?
        ORDER BY d LIMIT 30", [$limit, $limit, $limit, $limit]);

    $missing = rows("SELECT m.id, m.first_name, m.last_name, a.title FROM members m CROSS JOIN agreements a
        WHERE m.system_account = 0 AND m.status = 'aktif' AND a.is_active = 1 AND a.is_required = 1
          AND NOT EXISTS (SELECT 1 FROM member_agreements ma WHERE ma.member_id = m.id AND ma.agreement_id = a.id)
        ORDER BY m.first_name, m.last_name LIMIT 30");
?>
<div class="grid-2">
  <section class="card">
    <h2>Süresi dolan / yaklaşan belgeler</h2>
    <?php if (!$exp): ?><p class="muted">Önümüzdeki <?= $warnDays ?> gün içinde süresi dolan belge yok.</p><?php else: ?>
    <ul class="list">
      <?php foreach ($exp as $x): ?>
        <li><a href="<?= e(url('member', ['id' => $x['id']])) ?>"><?= e($x['first_name'] . ' ' . $x['last_name']) ?></a>
          <span class="muted small"><?= e($x['what']) ?> · <?= fmt_date($x['d']) ?></span><?= expiry_badge($x['d']) ?></li>
      <?php endforeach; ?>
    </ul><?php endif; ?>
  </section>
  <section class="card">
    <h2>İmzalanmamış zorunlu sözleşmeler</h2>
    <?php if (!$missing): ?><p class="muted">Tüm aktif üyelerin zorunlu sözleşme ve feragatnameleri tamam.</p><?php else: ?>
    <ul class="list">
      <?php foreach ($missing as $x): ?>
        <li><a href="<?= e(url('member', ['id' => $x['id']])) ?>"><?= e($x['first_name'] . ' ' . $x['last_name']) ?></a>
          <span class="badge badge-red"><?= e($x['title']) ?></span></li>
      <?php endforeach; ?>
    </ul><?php endif; ?>
  </section>
</div>
<?php endif; ?>

<?php if (can('attendance.manage')):
    $last = row('SELECT * FROM meetings ORDER BY meeting_date DESC, id DESC LIMIT 1');
    if ($last):
        $p = row('SELECT SUM(present) AS p, COUNT(*) AS t FROM attendance WHERE meeting_id = ?', [$last['id']]);
?>
<section class="card">
  <h2>Son toplantı</h2>
  <p><strong><?= e($last['title']) ?></strong> · <?= fmt_date($last['meeting_date']) ?> —
     <?= (int)$p['p'] ?> / <?= (int)$p['t'] ?> katılım</p>
  <a class="btn" href="<?= e(url('meeting', ['id' => $last['id']])) ?>">Yoklamayı aç</a>
  <a class="btn btn-ghost" href="<?= e(url('attendance')) ?>">Tüm toplantılar</a>
</section>
<?php endif; endif; ?>
<?php render_footer();
