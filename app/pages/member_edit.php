<?php
require_perm('members.edit');
$id = (int)get('id', '0');
$m = $id ? row('SELECT * FROM members WHERE id = ?', [$id]) : null;
if ($id && !$m) abort(404, 'Üye bulunamadı.');
$sens = can('members.sensitive');

$errors = [];
$data = $m ?? ['status' => 'aktif', 'join_date' => today()];
if ($m && $sens) {
    $data['tc'] = dec($m['tc_enc']);
    $data['medications'] = dec($m['medications_enc']);
    $data['allergies'] = dec($m['allergies_enc']);
    $data['health_notes'] = dec($m['health_notes_enc']);
}

if (is_post()) {
    require_post_csrf();
    $f = fn($k, $max = 255) => mb_substr((string)post($k), 0, $max);
    $in = [
        'member_no'        => $f('member_no', 20) ?: null,
        'first_name'       => $f('first_name', 80),
        'last_name'        => $f('last_name', 80),
        'gender'           => in_array(post('gender'), ['Kadın', 'Erkek'], true) ? post('gender') : null,
        'phone'            => $f('phone', 30) ?: null,
        'email'            => $f('email', 150) ?: null,
        'profession'       => $f('profession', 120) ?: null,
        'driving_license'  => $f('driving_license', 40) ?: null,
        'join_date'        => clean_date(post('join_date')),
        'status'           => post('status') === 'pasif' ? 'pasif' : 'aktif',
        'is_operational'   => post('is_operational') ? 1 : 0,
        'team'             => $f('team', 80) ?: null,
        'afad_accredited'  => post('afad_accredited') ? 1 : 0,
        'afad_no'          => $f('afad_no', 60) ?: null,
        'afad_date'        => clean_date(post('afad_date')),
        'afad_expiry'      => clean_date(post('afad_expiry')),
        'first_aid'        => post('first_aid') ? 1 : 0,
        'first_aid_no'     => $f('first_aid_no', 60) ?: null,
        'first_aid_expiry' => clean_date(post('first_aid_expiry')),
        'radio'            => post('radio') ? 1 : 0,
        'radio_class'      => $f('radio_class', 40) ?: null,
        'radio_callsign'   => $f('radio_callsign', 30) ?: null,
        'radio_no'         => $f('radio_no', 60) ?: null,
        'radio_expiry'     => clean_date(post('radio_expiry')),
        'notes'            => $f('notes', 2000) ?: null,
    ];
    if ($in['first_name'] === '' || $in['last_name'] === '') $errors[] = 'Ad ve soyad zorunludur.';
    if ($in['email'] && !filter_var($in['email'], FILTER_VALIDATE_EMAIL)) $errors[] = 'E-posta adresi geçersiz.';
    if ($in['member_no'] && val('SELECT id FROM members WHERE member_no = ? AND id <> ?', [$in['member_no'], $id])) $errors[] = 'Bu üye numarası başka bir üyede kayıtlı.';

    if ($sens) {
        $tc = preg_replace('/\D/', '', (string)post('tc'));
        if ($tc !== '' && !valid_tc($tc)) $errors[] = 'T.C. Kimlik No geçersiz.';
        $in['tc_enc'] = $tc !== '' ? enc($tc) : null;
        $in['tc_hash'] = $tc !== '' ? blind_index($tc) : null;
        if ($tc !== '' && val('SELECT id FROM members WHERE tc_hash = ? AND id <> ?', [$in['tc_hash'], $id])) $errors[] = 'Bu T.C. Kimlik No ile kayıtlı başka bir üye var.';
        $in['birth_date'] = clean_date(post('birth_date'));
        $in['address'] = $f('address', 500) ?: null;
        $in['blood_type'] = in_array(post('blood_type'), BLOOD_TYPES, true) ? post('blood_type') : null;
        $in['medications_enc'] = enc($f('medications', 1000));
        $in['allergies_enc'] = enc($f('allergies', 1000));
        $in['health_notes_enc'] = enc($f('health_notes', 1000));
        $in['emergency_name'] = $f('emergency_name', 120) ?: null;
        $in['emergency_phone'] = $f('emergency_phone', 30) ?: null;
        $in['emergency_relation'] = $f('emergency_relation', 60) ?: null;
    }

    $photo = $_FILES['photo'] ?? null;
    $hasPhoto = $photo && ($photo['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
    if ($hasPhoto && ($pe = upload_error($photo, ['image/jpeg' => 1, 'image/png' => 1, 'image/webp' => 1]))) $errors[] = 'Fotoğraf: ' . $pe;

    if (!$errors) {
        $in['updated_at'] = now();
        if ($id) {
            update('members', $in, $id);
            audit('member.update', 'member', $id, $in['first_name'] . ' ' . $in['last_name']);
        } else {
            $in['created_at'] = now();
            $id = insert('members', $in);
            audit('member.create', 'member', $id, $in['first_name'] . ' ' . $in['last_name']);
        }
        if ($hasPhoto) {
            try {
                q('UPDATE members SET photo = ? WHERE id = ?', [store_photo($photo, $id), $id]);
            } catch (Throwable $e) {
                flash('error', $e->getMessage());
            }
        }
        if (post('remove_photo') && !$hasPhoto && !empty($m['photo'])) {
            @unlink(storage_dir('photos') . '/' . basename($m['photo']));
            q('UPDATE members SET photo = NULL WHERE id = ?', [$id]);
        }
        flash('success', 'Üye bilgileri kaydedildi.');
        redirect('member', ['id' => $id]);
    }
    $data = array_merge($data, $_POST);
}

$d = fn($k) => e($data[$k] ?? '');
render_header($m ? 'Üye Düzenle' : 'Yeni Üye', 'members');
?>
<div class="page-head">
  <h1><?= $m ? e($m['first_name'] . ' ' . $m['last_name']) . ' · Düzenle' : 'Yeni Üye' ?></h1>
  <a class="btn btn-ghost" href="<?= e($m ? url('member', ['id' => $id]) : url('members')) ?>">Vazgeç</a>
</div>
<?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>

<form method="post" enctype="multipart/form-data" class="form">
  <?= csrf_field() ?>
  <section class="card">
    <h2>Kişisel bilgiler</h2>
    <div class="form-grid">
      <label>Ad * <input name="first_name" required maxlength="80" value="<?= $d('first_name') ?>"></label>
      <label>Soyad * <input name="last_name" required maxlength="80" value="<?= $d('last_name') ?>"></label>
      <?php if ($sens): ?>
      <label>T.C. Kimlik No <input name="tc" inputmode="numeric" pattern="[0-9]{11}" maxlength="11" value="<?= $d('tc') ?>" autocomplete="off"></label>
      <label>Doğum tarihi <input type="date" name="birth_date" value="<?= $d('birth_date') ?>"></label>
      <?php endif; ?>
      <label>Cinsiyet <select name="gender"><option value="">—</option>
        <?php foreach (['Kadın', 'Erkek'] as $g): ?><option<?= selected($data['gender'] ?? '', $g) ?>><?= $g ?></option><?php endforeach; ?></select></label>
      <label>Telefon <input type="tel" name="phone" maxlength="30" value="<?= $d('phone') ?>" placeholder="05xx xxx xx xx"></label>
      <label>E-posta <input type="email" name="email" maxlength="150" value="<?= $d('email') ?>"></label>
      <label>Meslek <input name="profession" maxlength="120" value="<?= $d('profession') ?>"></label>
      <label>Ehliyet sınıfı <input name="driving_license" maxlength="40" value="<?= $d('driving_license') ?>" placeholder="B, C, D…"></label>
      <?php if ($sens): ?><label class="span-2">Adres <textarea name="address" rows="2" maxlength="500"><?= $d('address') ?></textarea></label><?php endif; ?>
      <label class="span-2">Fotoğraf <input type="file" name="photo" accept="image/jpeg,image/png,image/webp">
        <?php if (!empty($m['photo'])): ?><span class="check"><input type="checkbox" name="remove_photo" value="1"> Mevcut fotoğrafı kaldır</span><?php endif; ?></label>
    </div>
  </section>

  <section class="card">
    <h2>Üyelik</h2>
    <div class="form-grid">
      <label>Üye no <input name="member_no" maxlength="20" value="<?= $d('member_no') ?>"></label>
      <label>Derneğe katılım tarihi <input type="date" name="join_date" value="<?= $d('join_date') ?>"></label>
      <label>Durum <select name="status"><option value="aktif"<?= selected($data['status'] ?? '', 'aktif') ?>>Aktif</option><option value="pasif"<?= selected($data['status'] ?? '', 'pasif') ?>>Pasif</option></select></label>
      <label>Ekip / Birim <input name="team" maxlength="80" value="<?= $d('team') ?>" placeholder="Arama Kurtarma, Lojistik…"></label>
      <label class="check"><input type="checkbox" name="is_operational" value="1"<?= checked($data['is_operational'] ?? 0) ?>> Operasyonel (sahaya çıkabilir)</label>
      <label class="span-2">Notlar (yalnızca yöneticiler görür) <textarea name="notes" rows="2" maxlength="2000"><?= $d('notes') ?></textarea></label>
    </div>
  </section>

  <?php if ($sens): ?>
  <section class="card card-alert">
    <h2>Sağlık & acil durum</h2>
    <p class="muted small">Bu bilgiler veritabanında şifreli saklanır ve yalnızca yetkili roller tarafından görülür.</p>
    <div class="form-grid">
      <label>Kan grubu <select name="blood_type"><option value="">—</option>
        <?php foreach (BLOOD_TYPES as $b): ?><option<?= selected($data['blood_type'] ?? '', $b) ?>><?= $b ?></option><?php endforeach; ?></select></label>
      <span></span>
      <label>Kullandığı ilaçlar <textarea name="medications" rows="2" maxlength="1000"><?= $d('medications') ?></textarea></label>
      <label>Alerjiler <textarea name="allergies" rows="2" maxlength="1000"><?= $d('allergies') ?></textarea></label>
      <label class="span-2">Kronik hastalık / sağlık notu <textarea name="health_notes" rows="2" maxlength="1000"><?= $d('health_notes') ?></textarea></label>
      <label>Acil durumda aranacak kişi <input name="emergency_name" maxlength="120" value="<?= $d('emergency_name') ?>"></label>
      <label>Yakınlık <input name="emergency_relation" maxlength="60" value="<?= $d('emergency_relation') ?>"></label>
      <label>Acil durum telefonu <input type="tel" name="emergency_phone" maxlength="30" value="<?= $d('emergency_phone') ?>"></label>
    </div>
  </section>
  <?php endif; ?>

  <section class="card">
    <h2>Lisans & akreditasyon</h2>
    <div class="form-grid">
      <label class="check span-2"><input type="checkbox" name="afad_accredited" value="1"<?= checked($data['afad_accredited'] ?? 0) ?>> AFAD tarafından akredite</label>
      <label>AFAD belge no <input name="afad_no" maxlength="60" value="<?= $d('afad_no') ?>"></label>
      <label>Akreditasyon tarihi <input type="date" name="afad_date" value="<?= $d('afad_date') ?>"></label>
      <label>Akreditasyon bitişi <input type="date" name="afad_expiry" value="<?= $d('afad_expiry') ?>"></label>
      <span></span>
      <label class="check span-2"><input type="checkbox" name="first_aid" value="1"<?= checked($data['first_aid'] ?? 0) ?>> İlk yardım lisansı var</label>
      <label>İlk yardım belge no <input name="first_aid_no" maxlength="60" value="<?= $d('first_aid_no') ?>"></label>
      <label>Geçerlilik bitişi <input type="date" name="first_aid_expiry" value="<?= $d('first_aid_expiry') ?>"></label>
      <label class="check span-2"><input type="checkbox" name="radio" value="1"<?= checked($data['radio'] ?? 0) ?>> Telsiz lisansı var</label>
      <label>Sınıf <input name="radio_class" maxlength="40" value="<?= $d('radio_class') ?>" placeholder="A, B, C / Amatör…"></label>
      <label>Çağrı işareti <input name="radio_callsign" maxlength="30" value="<?= $d('radio_callsign') ?>"></label>
      <label>Belge no <input name="radio_no" maxlength="60" value="<?= $d('radio_no') ?>"></label>
      <label>Geçerlilik bitişi <input type="date" name="radio_expiry" value="<?= $d('radio_expiry') ?>"></label>
    </div>
  </section>

  <div class="form-actions"><button class="btn btn-primary btn-lg">Kaydet</button></div>
</form>
<?php render_footer();
