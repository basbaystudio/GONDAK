<?php
$id = (int)get('id');
$m = row('SELECT * FROM members WHERE id = ?', [$id]);
if (!$m) abort(404, 'Üye bulunamadı.');
if (!can_view_member($id)) abort(403, 'Bu üyenin bilgilerini görüntüleme yetkiniz yok.');

$self = (int)current_user()['id'] === $id;
$sens = can_view_sensitive($id);
$docsOk = can_view_docs($id);
if ($sens && !$self) audit('member.view_sensitive', 'member', $id);

$trainings = rows('SELECT mt.*, t.name, t.category FROM member_trainings mt JOIN trainings t ON t.id = mt.training_id WHERE mt.member_id = ? ORDER BY mt.completed_date DESC', [$id]);
$docs = $docsOk ? rows('SELECT * FROM documents WHERE member_id = ? ORDER BY created_at DESC', [$id]) : [];
$agreements = rows('SELECT a.*, ma.id AS ma_id, ma.signed_date, ma.document_id, ma.notes AS ma_notes FROM agreements a
    LEFT JOIN member_agreements ma ON ma.agreement_id = a.id AND ma.member_id = ?
    WHERE a.is_active = 1 OR ma.id IS NOT NULL ORDER BY a.kind, a.title', [$id]);
$roles = rows('SELECT r.name FROM roles r JOIN member_roles mr ON mr.role_id = r.id WHERE mr.member_id = ?', [$id]);

function info_row(string $label, $value, bool $raw = false): void
{
    $v = ($value === null || $value === '') ? '<span class="muted">—</span>' : ($raw ? $value : nl2br(e($value)));
    echo '<div class="kv"><dt>' . e($label) . '</dt><dd>' . $v . '</dd></div>';
}
function yesno($v): string
{
    return $v ? '<span class="badge badge-green">Var</span>' : '<span class="badge badge-gray">Yok</span>';
}

render_header($m['first_name'] . ' ' . $m['last_name'], $self ? 'profile' : 'members');
?>
<div class="profile-head card">
  <?= avatar($m, 'avatar-xl') ?>
  <div class="ph-body">
    <h1><?= e($m['first_name'] . ' ' . $m['last_name']) ?></h1>
    <p class="muted"><?= $m['member_no'] ? 'Üye No: ' . e($m['member_no']) . ' · ' : '' ?><?= e($m['team'] ?: '') ?></p>
    <div class="tags">
      <span class="badge <?= $m['status'] === 'aktif' ? 'badge-green' : 'badge-gray' ?>"><?= $m['status'] === 'aktif' ? 'Aktif' : 'Pasif' ?></span>
      <span class="badge <?= $m['is_operational'] ? 'badge-yellow' : 'badge-gray' ?>"><?= $m['is_operational'] ? 'Operasyonel' : 'Operasyonel değil' ?></span>
      <?php if ($m['afad_accredited']): ?><span class="badge badge-dark">AFAD Akrediteli</span><?php endif; ?>
      <?php if ($sens && $m['blood_type']): ?><span class="badge badge-red">Kan: <?= e($m['blood_type']) ?></span><?php endif; ?>
      <?php foreach ($roles as $r): ?><span class="chip"><?= e($r['name']) ?></span><?php endforeach; ?>
    </div>
  </div>
  <div class="ph-actions">
    <?php if (can('members.edit')): ?><a class="btn btn-primary" href="<?= e(url('member_edit', ['id' => $id])) ?>">Düzenle</a><?php endif; ?>
    <?php if (can_any('accounts.manage', 'roles.manage')): ?><a class="btn" href="<?= e(url('member_account', ['id' => $id])) ?>">Giriş & Roller</a><?php endif; ?>
    <?php if ($self): ?><a class="btn" href="<?= e(url('password')) ?>">Şifre değiştir</a><?php endif; ?>
  </div>
</div>

<div class="grid-2">
  <section class="card">
    <h2>Kişisel bilgiler</h2>
    <dl class="kvs">
      <?php if ($sens): ?>
        <?php info_row('T.C. Kimlik No', dec($m['tc_enc'])); ?>
        <?php info_row('Doğum tarihi', $m['birth_date'] ? fmt_date($m['birth_date']) : null); ?>
      <?php endif; ?>
      <?php info_row('Cinsiyet', $m['gender']); ?>
      <?php info_row('Telefon', $m['phone'] ? '<a href="tel:' . e(preg_replace('/[^\d+]/', '', $m['phone'])) . '">' . e($m['phone']) . '</a>' : null, true); ?>
      <?php info_row('E-posta', $m['email']); ?>
      <?php if ($sens): ?><?php info_row('Adres', $m['address']); ?><?php endif; ?>
      <?php info_row('Meslek', $m['profession']); ?>
      <?php info_row('Ehliyet', $m['driving_license']); ?>
    </dl>
  </section>

  <section class="card">
    <h2>Üyelik</h2>
    <dl class="kvs">
      <?php info_row('Derneğe katılım', $m['join_date'] ? fmt_date($m['join_date']) : null); ?>
      <?php if ($m['join_date']): $y = (new DateTime($m['join_date']))->diff(new DateTime())->y; info_row('Üyelik süresi', $y . ' yıl'); endif; ?>
      <?php info_row('Durum', $m['status'] === 'aktif' ? 'Aktif' : 'Pasif'); ?>
      <?php info_row('Operasyonel', $m['is_operational'] ? 'Evet' : 'Hayır'); ?>
      <?php info_row('Ekip / Birim', $m['team']); ?>
      <?php if (can('members.edit') && $m['notes']): info_row('Notlar', $m['notes']); endif; ?>
    </dl>
  </section>

  <?php if ($sens): ?>
  <section class="card card-alert">
    <h2>Sağlık & acil durum</h2>
    <dl class="kvs">
      <?php info_row('Kan grubu', $m['blood_type']); ?>
      <?php info_row('Kullandığı ilaçlar', dec($m['medications_enc'])); ?>
      <?php info_row('Alerjiler', dec($m['allergies_enc'])); ?>
      <?php info_row('Sağlık notu / kronik', dec($m['health_notes_enc'])); ?>
      <?php info_row('Acil durumda aranacak', trim(($m['emergency_name'] ?? '') . ($m['emergency_relation'] ? ' (' . $m['emergency_relation'] . ')' : ''))); ?>
      <?php info_row('Acil durum telefonu', $m['emergency_phone']); ?>
    </dl>
  </section>
  <?php endif; ?>

  <section class="card">
    <h2>Lisans & akreditasyon</h2>
    <dl class="kvs">
      <?php info_row('AFAD akreditasyonu', yesno($m['afad_accredited']) . ($m['afad_no'] ? ' <span class="muted small">No: ' . e($m['afad_no']) . '</span>' : '') . ($m['afad_expiry'] ? ' <span class="small">Bitiş ' . fmt_date($m['afad_expiry']) . '</span> ' . expiry_badge($m['afad_expiry']) : ''), true); ?>
      <?php info_row('İlk yardım lisansı', yesno($m['first_aid']) . ($m['first_aid_no'] ? ' <span class="muted small">No: ' . e($m['first_aid_no']) . '</span>' : '') . ($m['first_aid_expiry'] ? ' <span class="small">Bitiş ' . fmt_date($m['first_aid_expiry']) . '</span> ' . expiry_badge($m['first_aid_expiry']) : ''), true); ?>
      <?php info_row('Telsiz lisansı', yesno($m['radio']) . ($m['radio_class'] ? ' <span class="small">' . e($m['radio_class']) . '</span>' : '') . ($m['radio_callsign'] ? ' <span class="muted small">Çağrı: ' . e($m['radio_callsign']) . '</span>' : '') . ($m['radio_expiry'] ? ' <span class="small">Bitiş ' . fmt_date($m['radio_expiry']) . '</span> ' . expiry_badge($m['radio_expiry']) : ''), true); ?>
    </dl>
  </section>
</div>

<section class="card">
  <div class="card-head"><h2>Aldığı eğitimler <span class="count"><?= count($trainings) ?></span></h2></div>
  <?php if ($trainings): ?>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Eğitim</th><th>Tarih</th><th>Geçerlilik</th><th>Veren kurum</th><th>Saat</th><th>Sertifika</th><?php if (can('trainings.manage')): ?><th></th><?php endif; ?></tr></thead>
    <tbody>
    <?php foreach ($trainings as $t): ?>
      <tr>
        <td><strong><?= e($t['name']) ?></strong><?= $t['category'] ? '<br><span class="muted small">' . e($t['category']) . '</span>' : '' ?></td>
        <td><?= fmt_date($t['completed_date']) ?></td>
        <td><?= $t['expiry_date'] ? fmt_date($t['expiry_date']) . ' ' . expiry_badge($t['expiry_date']) : '<span class="muted">Süresiz</span>' ?></td>
        <td><?= e($t['provider'] ?: '—') ?></td>
        <td><?= $t['hours'] ? (int)$t['hours'] : '—' ?></td>
        <td><?= e($t['certificate_no'] ?: '') ?>
          <?php if ($t['document_id'] && $docsOk): ?><a class="small" href="<?= e(url('file', ['id' => $t['document_id']])) ?>" target="_blank">Belge</a><?php endif; ?></td>
        <?php if (can('trainings.manage')): ?>
        <td><form method="post" action="<?= e(url('member_training')) ?>" data-confirm="Bu eğitim kaydı silinsin mi?">
          <?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $t['id'] ?>"><input type="hidden" name="member_id" value="<?= $id ?>">
          <button class="btn btn-sm btn-danger-ghost">Sil</button></form></td>
        <?php endif; ?>
      </tr>
    <?php endforeach; ?>
    </tbody></table></div>
  <?php else: ?><p class="muted">Henüz eğitim kaydı yok.</p><?php endif; ?>

  <?php if (can('trainings.manage')): $catalog = rows('SELECT id, name, validity_months FROM trainings WHERE is_active = 1 ORDER BY name'); ?>
  <details class="add-box">
    <summary class="btn btn-sm">+ Eğitim ekle</summary>
    <?php if (!$catalog): ?><p class="muted">Önce <a href="<?= e(url('trainings')) ?>">eğitim kataloğuna</a> eğitim ekleyin.</p><?php else: ?>
    <form method="post" action="<?= e(url('member_training')) ?>" enctype="multipart/form-data" class="form form-grid">
      <?= csrf_field() ?><input type="hidden" name="action" value="add"><input type="hidden" name="member_id" value="<?= $id ?>">
      <label>Eğitim <select name="training_id" required>
        <?php foreach ($catalog as $c): ?><option value="<?= $c['id'] ?>" data-validity="<?= (int)$c['validity_months'] ?>"><?= e($c['name']) ?></option><?php endforeach; ?>
      </select></label>
      <label>Tamamlanma tarihi <input type="date" name="completed_date" required max="<?= today() ?>"></label>
      <label>Geçerlilik bitişi <input type="date" name="expiry_date"><small class="muted">Boş bırakılırsa katalogdaki süre uygulanır.</small></label>
      <label>Veren kurum <input name="provider" maxlength="150" placeholder="AFAD, Kızılay, GÖNDAK…"></label>
      <label>Süre (saat) <input type="number" name="hours" min="0" max="2000"></label>
      <label>Sertifika no <input name="certificate_no" maxlength="80"></label>
      <label class="span-2">Sertifika dosyası (isteğe bağlı) <input type="file" name="file" accept=".pdf,image/*,.doc,.docx"></label>
      <label class="span-2">Not <input name="notes" maxlength="500"></label>
      <button class="btn btn-primary">Kaydet</button>
    </form><?php endif; ?>
  </details>
  <?php endif; ?>
</section>

<section class="card">
  <div class="card-head"><h2>Sözleşmeler & feragatnameler</h2></div>
  <?php if ($agreements): ?>
  <ul class="list">
    <?php foreach ($agreements as $a): ?>
      <li>
        <span><strong><?= e($a['title']) ?></strong> <span class="muted small"><?= $a['kind'] === 'feragatname' ? 'Feragatname' : 'Sözleşme' ?><?= $a['version'] ? ' · v' . e($a['version']) : '' ?></span></span>
        <?php if ($a['ma_id']): ?>
          <span class="badge badge-green">İmzalandı · <?= fmt_date($a['signed_date']) ?></span>
          <?php if ($a['document_id'] && $docsOk): ?><a class="small" href="<?= e(url('file', ['id' => $a['document_id']])) ?>" target="_blank">İmzalı kopya</a><?php endif; ?>
          <?php if (can('documents.manage')): ?>
            <form method="post" action="<?= e(url('member_agreement')) ?>" class="inline" data-confirm="İmza kaydı kaldırılsın mı?">
              <?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $a['ma_id'] ?>"><input type="hidden" name="member_id" value="<?= $id ?>">
              <button class="btn btn-sm btn-danger-ghost">Kaldır</button></form>
          <?php endif; ?>
        <?php else: ?>
          <span class="badge <?= $a['is_required'] ? 'badge-red' : 'badge-gray' ?>"><?= $a['is_required'] ? 'İmzalanmadı (zorunlu)' : 'İmzalanmadı' ?></span>
        <?php endif; ?>
      </li>
    <?php endforeach; ?>
  </ul>
  <?php else: ?><p class="muted">Tanımlı sözleşme / feragatname yok.</p><?php endif; ?>

  <?php if (can('documents.manage')):
      $unsigned = array_filter($agreements, fn($a) => !$a['ma_id'] && $a['is_active']); ?>
    <?php if ($unsigned): ?>
    <details class="add-box">
      <summary class="btn btn-sm">+ İmza kaydı ekle</summary>
      <form method="post" action="<?= e(url('member_agreement')) ?>" enctype="multipart/form-data" class="form form-grid">
        <?= csrf_field() ?><input type="hidden" name="action" value="add"><input type="hidden" name="member_id" value="<?= $id ?>">
        <label>Sözleşme / feragatname <select name="agreement_id" required>
          <?php foreach ($unsigned as $a): ?><option value="<?= $a['id'] ?>"><?= e($a['title']) ?></option><?php endforeach; ?></select></label>
        <label>İmza tarihi <input type="date" name="signed_date" required value="<?= today() ?>" max="<?= today() ?>"></label>
        <label class="span-2">İmzalı kopya (PDF / fotoğraf) <input type="file" name="file" accept=".pdf,image/*"></label>
        <label class="span-2">Not <input name="notes" maxlength="250"></label>
        <button class="btn btn-primary">Kaydet</button>
      </form>
    </details>
    <?php endif; ?>
  <?php endif; ?>
</section>

<?php if ($docsOk): ?>
<section class="card">
  <div class="card-head"><h2>Belgeler <span class="count"><?= count($docs) ?></span></h2></div>
  <?php if ($docs): ?>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Belge</th><th>Tür</th><th>Geçerlilik</th><th>Yüklenme</th><th></th></tr></thead>
    <tbody>
    <?php foreach ($docs as $d): ?>
      <tr>
        <td><a href="<?= e(url('file', ['id' => $d['id']])) ?>" target="_blank"><?= e($d['title']) ?></a><br><span class="muted small"><?= e($d['original_name']) ?> · <?= human_size((int)$d['size']) ?></span></td>
        <td><?= e(DOC_CATEGORIES[$d['category']] ?? $d['category']) ?></td>
        <td><?= $d['expiry_date'] ? fmt_date($d['expiry_date']) . ' ' . expiry_badge($d['expiry_date']) : '—' ?></td>
        <td><?= fmt_date($d['created_at']) ?></td>
        <td class="nowrap">
          <a class="btn btn-sm" href="<?= e(url('file', ['id' => $d['id'], 'dl' => 1])) ?>">İndir</a>
          <?php if (can('documents.manage')): ?>
          <form method="post" action="<?= e(url('member_doc')) ?>" class="inline" data-confirm="Belge kalıcı olarak silinsin mi?">
            <?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $d['id'] ?>"><input type="hidden" name="member_id" value="<?= $id ?>">
            <button class="btn btn-sm btn-danger-ghost">Sil</button></form>
          <?php endif; ?>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody></table></div>
  <?php else: ?><p class="muted">Yüklenmiş belge yok.</p><?php endif; ?>

  <?php if (can('documents.manage')): ?>
  <details class="add-box">
    <summary class="btn btn-sm">+ Belge yükle</summary>
    <form method="post" action="<?= e(url('member_doc')) ?>" enctype="multipart/form-data" class="form form-grid">
      <?= csrf_field() ?><input type="hidden" name="action" value="add"><input type="hidden" name="member_id" value="<?= $id ?>">
      <label>Belge türü <select name="category"><?php foreach (DOC_CATEGORIES as $k => $v): ?><option value="<?= $k ?>"><?= e($v) ?></option><?php endforeach; ?></select></label>
      <label>Başlık <input name="title" maxlength="200" placeholder="örn. İlk Yardım Sertifikası 2026"></label>
      <label>Geçerlilik bitişi (varsa) <input type="date" name="expiry_date"></label>
      <label>Dosya <input type="file" name="file" required accept=".pdf,image/*,.doc,.docx"></label>
      <button class="btn btn-primary">Yükle</button>
    </form>
  </details>
  <?php endif; ?>
</section>
<?php endif; ?>

<?php if (can('attendance.manage')):
    $att = row('SELECT SUM(present) AS p, COUNT(*) AS t, SUM(CASE WHEN present = 0 AND excused = 1 THEN 1 ELSE 0 END) AS ex FROM attendance WHERE member_id = ?', [$id]);
    $t = (int)$att['t']; $p = (int)$att['p']; ?>
<section class="card">
  <h2>Toplantı katılımı <span class="muted small">(yalnızca yoklama yetkisi olanlar görür)</span></h2>
  <?php if ($t): ?>
  <div class="att-summary">
    <span><strong><?= $p ?></strong> katıldı</span>
    <span><strong><?= $t - $p ?></strong> katılmadı<?= (int)$att['ex'] ? ' (' . (int)$att['ex'] . ' mazeretli)' : '' ?></span>
    <span><strong>%<?= round($p * 100 / $t) ?></strong> katılım</span>
  </div>
  <progress class="bar" max="100" value="<?= round($p * 100 / $t) ?>"></progress>
  <?php else: ?><p class="muted">Bu üye için yoklama kaydı yok.</p><?php endif; ?>
</section>
<?php endif; ?>

<?php if (can('members.delete') && !$self): ?>
<section class="card danger-zone">
  <h2>Kaydı sil</h2>
  <p class="muted">Üyenin tüm bilgileri, eğitimleri, belgeleri ve yoklama kayıtları kalıcı olarak silinir (KVKK silme talebi). Ayrılan üyeler için genellikle <strong>Pasif</strong> durumu yeterlidir.</p>
  <form method="post" action="<?= e(url('member_delete')) ?>" data-confirm="<?= e($m['first_name'] . ' ' . $m['last_name']) ?> kalıcı olarak silinecek. Emin misiniz?">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= $id ?>">
    <button class="btn btn-danger">Üyeyi kalıcı sil</button>
  </form>
</section>
<?php endif; ?>
<?php render_footer();
