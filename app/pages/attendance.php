<?php
require_perm('attendance.manage');

if (is_post()) {
    require_post_csrf();
    $date = clean_date(post('meeting_date'));
    $title = mb_substr((string)post('title'), 0, 200) ?: 'Haftalık toplantı';
    if (!$date) { flash('error', 'Toplantı tarihi gerekli.'); redirect('attendance'); }
    $id = insert('meetings', ['title' => $title, 'meeting_date' => $date, 'location' => mb_substr((string)post('location'), 0, 150) ?: null,
        'notes' => null, 'created_by' => current_user()['id'], 'created_at' => now()]);
    audit('meeting.create', 'meeting', $id, "$title $date");
    redirect('meeting', ['id' => $id]);
}

$period = get('period', 'year');
$since = match ($period) {
    '3m'  => date('Y-m-d', strtotime('-3 months')),
    'all' => '1900-01-01',
    default => date('Y') . '-01-01',
};
$meetings = rows('SELECT mt.*, (SELECT SUM(present) FROM attendance a WHERE a.meeting_id = mt.id) AS p, (SELECT COUNT(*) FROM attendance a WHERE a.meeting_id = mt.id) AS t
    FROM meetings mt WHERE meeting_date >= ? ORDER BY meeting_date DESC, id DESC', [$since]);
$stats = rows("SELECT m.id, m.first_name, m.last_name, m.status,
        SUM(CASE WHEN a.present = 1 THEN 1 ELSE 0 END) AS came,
        SUM(CASE WHEN a.present = 0 AND a.excused = 0 THEN 1 ELSE 0 END) AS missed,
        SUM(CASE WHEN a.present = 0 AND a.excused = 1 THEN 1 ELSE 0 END) AS excused,
        COUNT(a.meeting_id) AS total
    FROM members m
    LEFT JOIN attendance a ON a.member_id = m.id AND a.meeting_id IN (SELECT id FROM meetings WHERE meeting_date >= ?)
    WHERE m.system_account = 0 AND (m.status = 'aktif' OR a.meeting_id IS NOT NULL)
    GROUP BY m.id, m.first_name, m.last_name, m.status
    ORDER BY came DESC, m.first_name", [$since]);

render_header('Toplantı Yoklaması', 'attendance');
?>
<div class="page-head">
  <div><h1>Toplantı Yoklaması</h1><p class="muted">Bu bölümü yalnızca yoklama yetkisi olan ekip görür.</p></div>
</div>

<section class="card">
  <h2>Yeni yoklama başlat</h2>
  <form method="post" class="form form-inline">
    <?= csrf_field() ?>
    <label>Tarih <input type="date" name="meeting_date" required value="<?= today() ?>"></label>
    <label>Başlık <input name="title" value="Haftalık toplantı" maxlength="200"></label>
    <label>Yer <input name="location" maxlength="150" placeholder="Dernek merkezi"></label>
    <button class="btn btn-primary">Yoklamayı aç</button>
  </form>
</section>

<div class="tabs">
  <?php foreach (['3m' => 'Son 3 ay', 'year' => 'Bu yıl', 'all' => 'Tümü'] as $k => $v): ?>
    <a class="<?= $period === $k ? 'active' : '' ?>" href="<?= e(url('attendance', ['period' => $k])) ?>"><?= $v ?></a>
  <?php endforeach; ?>
</div>

<div class="grid-2 grid-wide-first">
<section class="card">
  <h2>Üye katılım istatistikleri</h2>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Üye</th><th class="num">Geldi</th><th class="num">Gelmedi</th><th class="num">Mazeretli</th><th>Katılım</th></tr></thead>
    <tbody>
    <?php foreach ($stats as $s): $t = (int)$s['total']; $rate = $t ? round($s['came'] * 100 / $t) : null; ?>
      <tr<?= $s['status'] === 'pasif' ? ' class="is-passive"' : '' ?>>
        <td><a href="<?= e(url('member', ['id' => $s['id']])) ?>"><?= e($s['first_name'] . ' ' . $s['last_name']) ?></a></td>
        <td class="num"><strong><?= (int)$s['came'] ?></strong></td>
        <td class="num"><?= (int)$s['missed'] ?></td>
        <td class="num"><?= (int)$s['excused'] ?></td>
        <td class="rate"><?php if ($rate !== null): ?><progress class="bar <?= $rate < 50 ? 'low' : '' ?>" max="100" value="<?= $rate ?>"></progress> %<?= $rate ?><?php else: ?><span class="muted">—</span><?php endif; ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table></div>
</section>

<section class="card">
  <h2>Toplantılar <span class="count"><?= count($meetings) ?></span></h2>
  <?php if (!$meetings): ?><p class="muted">Bu dönemde toplantı yok.</p><?php endif; ?>
  <ul class="list">
    <?php foreach ($meetings as $mt): ?>
      <li><a href="<?= e(url('meeting', ['id' => $mt['id']])) ?>"><strong><?= fmt_date($mt['meeting_date']) ?></strong> · <?= e($mt['title']) ?></a>
        <span class="badge badge-dark"><?= (int)$mt['p'] ?>/<?= (int)$mt['t'] ?></span></li>
    <?php endforeach; ?>
  </ul>
</section>
</div>
<?php render_footer();
