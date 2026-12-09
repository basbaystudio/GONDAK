<?php
require_perm('attendance.manage');
$id = (int)(get('id') ?: post('id'));
$mt = row('SELECT * FROM meetings WHERE id = ?', [$id]);
if (!$mt) abort(404, 'Toplantı bulunamadı.');

if (is_post()) {
    require_post_csrf();
    if (post('action') === 'delete') {
        q('DELETE FROM attendance WHERE meeting_id = ?', [$id]);
        q('DELETE FROM meetings WHERE id = ?', [$id]);
        audit('meeting.delete', 'meeting', $id, $mt['title'] . ' ' . $mt['meeting_date']);
        flash('success', 'Toplantı silindi.');
        redirect('attendance');
    }
    $present = array_map('intval', (array)($_POST['present'] ?? []));
    $excused = array_map('intval', (array)($_POST['excused'] ?? []));
    $listed = array_map('intval', (array)($_POST['listed'] ?? []));
    $valid = array_column(rows('SELECT id FROM members WHERE system_account = 0'), 'id', 'id');
    db()->beginTransaction();
    q('DELETE FROM attendance WHERE meeting_id = ?', [$id]);
    foreach (array_unique($listed) as $mid) {
        if (!isset($valid[$mid])) continue;
        $p = in_array($mid, $present, true) ? 1 : 0;
        insert('attendance', ['meeting_id' => $id, 'member_id' => $mid, 'present' => $p, 'excused' => (!$p && in_array($mid, $excused, true)) ? 1 : 0]);
    }
    $date = clean_date(post('meeting_date')) ?: $mt['meeting_date'];
    update('meetings', ['title' => mb_substr((string)post('title'), 0, 200) ?: $mt['title'], 'meeting_date' => $date,
        'notes' => mb_substr((string)post('notes'), 0, 2000) ?: null], $id);
    db()->commit();
    audit('meeting.attendance', 'meeting', $id, count($present) . ' katılım');
    flash('success', 'Yoklama kaydedildi: ' . count(array_intersect($present, $listed)) . ' kişi katıldı.');
    redirect('meeting', ['id' => $id]);
}

$rec = [];
foreach (rows('SELECT * FROM attendance WHERE meeting_id = ?', [$id]) as $a) $rec[(int)$a['member_id']] = $a;
$people = rows("SELECT id, first_name, last_name, photo, team, status FROM members WHERE system_account = 0 AND (status = 'aktif' OR id IN (SELECT member_id FROM attendance WHERE meeting_id = ?)) ORDER BY first_name, last_name", [$id]);
$presentCount = count(array_filter($rec, fn($a) => $a['present']));

render_header('Yoklama', 'attendance');
?>
<form method="post" class="form attendance-form">
  <?= csrf_field() ?><input type="hidden" name="id" value="<?= $id ?>">
  <div class="page-head">
    <div><h1>Yoklama</h1><p class="muted"><span data-present-count><?= $presentCount ?></span> / <?= count($people) ?> katıldı</p></div>
    <div class="actions">
      <button type="button" class="btn btn-ghost" data-check-all>Tümünü işaretle</button>
      <button class="btn btn-primary">Kaydet</button>
    </div>
  </div>
  <section class="card form-inline">
    <label>Tarih <input type="date" name="meeting_date" value="<?= e($mt['meeting_date']) ?>"></label>
    <label>Başlık <input name="title" value="<?= e($mt['title']) ?>" maxlength="200"></label>
    <label class="grow">Not <input name="notes" value="<?= e($mt['notes']) ?>" maxlength="2000" placeholder="Gündem, alınan kararlar…"></label>
  </section>

  <input type="search" class="att-search" placeholder="İsim ara…" data-filter=".att-row">
  <div class="att-list">
    <?php foreach ($people as $p): $r = $rec[(int)$p['id']] ?? null; ?>
      <div class="att-row" data-name="<?= e(mb_strtolower($p['first_name'] . ' ' . $p['last_name'])) ?>">
        <input type="hidden" name="listed[]" value="<?= $p['id'] ?>">
        <label class="att-main">
          <input type="checkbox" name="present[]" value="<?= $p['id'] ?>"<?= checked($r && $r['present']) ?> class="att-check">
          <span class="tick" aria-hidden="true"></span>
          <?= avatar($p) ?>
          <span><strong><?= e($p['first_name'] . ' ' . $p['last_name']) ?></strong><br><span class="muted small"><?= e($p['team'] ?: '') ?><?= $p['status'] === 'pasif' ? ' · Pasif' : '' ?></span></span>
        </label>
        <label class="att-excuse"><input type="checkbox" name="excused[]" value="<?= $p['id'] ?>"<?= checked($r && $r['excused']) ?>> Mazeretli</label>
      </div>
    <?php endforeach; ?>
  </div>
  <div class="form-actions sticky-actions"><button class="btn btn-primary btn-lg">Yoklamayı kaydet</button></div>
</form>

<form method="post" class="danger-inline" data-confirm="Bu toplantı ve yoklaması silinsin mi?">
  <?= csrf_field() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="action" value="delete">
  <button class="btn btn-sm btn-danger-ghost">Toplantıyı sil</button>
</form>
<?php render_footer();
