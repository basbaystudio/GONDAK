<?php
require_perm('members.view');

$qStr = get('q');
$status = get('status');
$op = get('op');
$lic = get('lic');
$training = (int)get('training', '0');

$where = ['m.system_account = 0'];
$params = [];
if ($qStr !== '') {
    $digits = preg_replace('/\D/', '', $qStr);
    if (strlen($digits) === 11 && can('members.sensitive')) {
        $where[] = 'm.tc_hash = ?';
        $params[] = blind_index($digits);
    } else {
        $where[] = "(m.first_name LIKE ? OR m.last_name LIKE ? OR (m.first_name || ' ' || m.last_name) LIKE ? OR m.member_no LIKE ? OR m.phone LIKE ? OR m.team LIKE ?)";
        $like = '%' . $qStr . '%';
        array_push($params, $like, $like, $like, $like, $like, $like);
    }
}
if (in_array($status, ['aktif', 'pasif'], true)) { $where[] = 'm.status = ?'; $params[] = $status; }
if ($op === '1' || $op === '0') { $where[] = 'm.is_operational = ?'; $params[] = (int)$op; }
if ($lic === 'afad') $where[] = 'm.afad_accredited = 1';
if ($lic === 'ilkyardim') $where[] = 'm.first_aid = 1';
if ($lic === 'telsiz') $where[] = 'm.radio = 1';
if ($training > 0) { $where[] = 'EXISTS (SELECT 1 FROM member_trainings mt WHERE mt.member_id = m.id AND mt.training_id = ?)'; $params[] = $training; }

$sql = 'SELECT m.* , (SELECT COUNT(*) FROM member_trainings mt WHERE mt.member_id = m.id) AS tcount FROM members m'
    . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
    . ' ORDER BY m.status ASC, m.first_name, m.last_name';
if (db_driver() === 'mysql') $sql = str_replace("(m.first_name || ' ' || m.last_name)", "CONCAT(m.first_name, ' ', m.last_name)", $sql);
$list = rows($sql, $params);
$trainings = rows('SELECT id, name FROM trainings ORDER BY name');

render_header('Üyeler', 'members');
?>
<div class="page-head">
  <div><h1>Üyeler</h1><p class="muted"><?= count($list) ?> kayıt</p></div>
  <div class="actions">
    <?php if (can('export')): ?><a class="btn btn-ghost" href="<?= e(url('export')) ?>">CSV indir</a><?php endif; ?>
    <?php if (can('members.edit')): ?><a class="btn btn-primary" href="<?= e(url('member_edit')) ?>">+ Yeni üye</a><?php endif; ?>
  </div>
</div>

<form class="filters card" method="get" action="<?= e(base()) ?>/">
  <input type="hidden" name="r" value="members">
  <input type="search" name="q" value="<?= e($qStr) ?>" placeholder="Ad, soyad, üye no, telefon<?= can('members.sensitive') ? ', TC' : '' ?>…">
  <select name="status"><option value="">Tüm durumlar</option>
    <option value="aktif"<?= selected($status, 'aktif') ?>>Aktif</option><option value="pasif"<?= selected($status, 'pasif') ?>>Pasif</option></select>
  <select name="op"><option value="">Operasyonel / değil</option>
    <option value="1"<?= selected($op, '1') ?>>Operasyonel</option><option value="0"<?= selected($op, '0') ?>>Operasyonel değil</option></select>
  <select name="lic"><option value="">Tüm lisanslar</option>
    <option value="afad"<?= selected($lic, 'afad') ?>>AFAD akrediteli</option>
    <option value="ilkyardim"<?= selected($lic, 'ilkyardim') ?>>İlk yardım lisanslı</option>
    <option value="telsiz"<?= selected($lic, 'telsiz') ?>>Telsiz lisanslı</option></select>
  <select name="training"><option value="0">Tüm eğitimler</option>
    <?php foreach ($trainings as $t): ?><option value="<?= $t['id'] ?>"<?= selected($training, $t['id']) ?>><?= e($t['name']) ?></option><?php endforeach; ?></select>
  <button class="btn">Filtrele</button>
  <?php if ($_GET !== ['r' => 'members']): ?><a class="btn btn-ghost" href="<?= e(url('members')) ?>">Temizle</a><?php endif; ?>
</form>

<div class="member-grid">
<?php foreach ($list as $m): ?>
  <a class="member-card <?= $m['status'] === 'pasif' ? 'is-passive' : '' ?>" href="<?= e(url('member', ['id' => $m['id']])) ?>">
    <?= avatar($m) ?>
    <div class="mc-body">
      <strong><?= e($m['first_name'] . ' ' . $m['last_name']) ?></strong>
      <span class="muted small"><?= $m['member_no'] ? 'No: ' . e($m['member_no']) . ' · ' : '' ?><?= e($m['team'] ?: 'Ekip atanmamış') ?></span>
      <span class="tags">
        <span class="badge <?= $m['status'] === 'aktif' ? 'badge-green' : 'badge-gray' ?>"><?= $m['status'] === 'aktif' ? 'Aktif' : 'Pasif' ?></span>
        <?php if ($m['is_operational']): ?><span class="badge badge-yellow">Operasyonel</span><?php endif; ?>
        <?php if ($m['afad_accredited']): ?><span class="badge badge-dark">AFAD</span><?php endif; ?>
        <?php if ($m['first_aid']): ?><span class="badge badge-dark">İlk Yardım</span><?php endif; ?>
        <?php if ($m['radio']): ?><span class="badge badge-dark">Telsiz</span><?php endif; ?>
        <?php if (can('members.sensitive') && $m['blood_type']): ?><span class="badge badge-red"><?= e($m['blood_type']) ?></span><?php endif; ?>
      </span>
    </div>
    <span class="mc-count" title="Eğitim sayısı"><?= (int)$m['tcount'] ?><small>eğitim</small></span>
  </a>
<?php endforeach; ?>
<?php if (!$list): ?><p class="muted card">Kriterlere uyan üye bulunamadı.</p><?php endif; ?>
</div>
<?php render_footer();
