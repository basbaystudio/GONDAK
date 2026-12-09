<?php
const EVENT_CATS = [
    'egitim'    => 'Eğitim',
    'tatbikat'  => 'Tatbikat',
    'toplanti'  => 'Toplantı',
    'operasyon' => 'Operasyon / Görev',
    'sosyal'    => 'Sosyal / Tanıtım',
    'diger'     => 'Diğer',
];
const TR_MONTHS = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TR_DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

// .ics indirme (telefon takvimine ekle)
if (get('ics')) {
    $ev = row('SELECT * FROM events WHERE id = ?', [(int)get('ics')]);
    if (!$ev) abort(404, 'Etkinlik bulunamadı.');
    $fmt = fn($d) => gmdate('Ymd\THis\Z', strtotime($d));
    $esc = fn($s) => str_replace(["\\", ";", ",", "\r\n", "\n"], ["\\\\", "\;", "\\,", "\\n", "\\n"], (string)$s);
    header('Content-Type: text/calendar; charset=utf-8');
    header('Content-Disposition: attachment; filename="gondak-etkinlik-' . $ev['id'] . '.ics"');
    echo "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//GONDAK//Uye Paneli//TR\r\nBEGIN:VEVENT\r\n";
    echo 'UID:gondak-event-' . $ev['id'] . "@dijispark.com\r\nDTSTAMP:" . gmdate('Ymd\THis\Z') . "\r\n";
    echo 'DTSTART:' . $fmt($ev['start_at']) . "\r\nDTEND:" . $fmt($ev['end_at'] ?: date('Y-m-d H:i:s', strtotime($ev['start_at']) + 7200)) . "\r\n";
    echo 'SUMMARY:' . $esc($ev['title']) . "\r\nLOCATION:" . $esc($ev['location']) . "\r\nDESCRIPTION:" . $esc($ev['description']) . "\r\n";
    echo "END:VEVENT\r\nEND:VCALENDAR\r\n";
    exit;
}

$errors = [];
if (is_post()) {
    require_post_csrf();
    require_perm('events.manage');
    $action = post('action');
    $eid = (int)post('id');
    if ($action === 'delete' && $eid) {
        $t = val('SELECT title FROM events WHERE id = ?', [$eid]);
        q('DELETE FROM events WHERE id = ?', [$eid]);
        audit('event.delete', 'event', $eid, (string)$t);
        flash('success', 'Etkinlik silindi.');
        redirect('calendar');
    }
    $date = clean_date(post('date'));
    $allDay = post('all_day') ? 1 : 0;
    $st = preg_match('/^\d{2}:\d{2}$/', (string)post('start_time')) ? post('start_time') : '09:00';
    $et = preg_match('/^\d{2}:\d{2}$/', (string)post('end_time')) ? post('end_time') : '';
    $endDate = clean_date(post('end_date')) ?: $date;
    $data = [
        'title'       => mb_substr((string)post('title'), 0, 200),
        'category'    => isset(EVENT_CATS[post('category')]) ? post('category') : 'diger',
        'start_at'    => $date ? $date . ' ' . ($allDay ? '00:00' : $st) . ':00' : null,
        'end_at'      => $date ? ($allDay ? $endDate . ' 23:59:00' : ($et ? $endDate . ' ' . $et . ':00' : null)) : null,
        'all_day'     => $allDay,
        'location'    => mb_substr((string)post('location'), 0, 200) ?: null,
        'description' => mb_substr((string)post('description'), 0, 3000) ?: null,
        'updated_at'  => now(),
    ];
    if ($data['title'] === '' || !$date) $errors[] = 'Başlık ve tarih zorunludur.';
    if ($data['end_at'] && $data['end_at'] < $data['start_at']) $errors[] = 'Bitiş, başlangıçtan önce olamaz.';
    if (!$errors) {
        if ($eid) { update('events', $data, $eid); audit('event.update', 'event', $eid, $data['title']); }
        else { $data += ['created_by' => current_user()['id'], 'created_at' => now()]; $eid = insert('events', $data); audit('event.create', 'event', $eid, $data['title']); }

        if (post('notify') && can('notify.send')) {
            $ids = array_column(rows("SELECT id FROM members WHERE login_enabled = 1 AND status = 'aktif'"), 'id');
            $when = fmt_date($date) . ($allDay ? '' : ' ' . $st);
            $body = $when . ($data['location'] ? ' · ' . $data['location'] : '');
            [$ok, $fail] = push_to_members($ids, '📅 ' . $data['title'], $body, url('calendar', ['event' => $eid]));
            insert('notifications', ['title' => $data['title'], 'body' => $body, 'link' => url('calendar', ['event' => $eid]), 'target' => 'Etkinlik · aktif üyeler',
                'recipients' => count($ids), 'sent_ok' => $ok, 'sent_fail' => $fail, 'created_by' => current_user()['id'], 'created_at' => now()]);
            flash('info', "Bildirim $ok cihaza gönderildi.");
        }
        flash('success', 'Etkinlik kaydedildi.');
        redirect('calendar', ['ym' => substr($date, 0, 7), 'event' => $eid]);
    }
}

$ym = preg_match('/^\d{4}-\d{2}$/', get('ym')) ? get('ym') : date('Y-m');
$first = new DateTime($ym . '-01');
$y = (int)$first->format('Y'); $mo = (int)$first->format('n');
$gridStart = (clone $first)->modify('-' . ((int)$first->format('N') - 1) . ' days');
$gridEnd = (clone $gridStart)->modify('+41 days');
$events = rows('SELECT * FROM events WHERE start_at <= ? AND COALESCE(end_at, start_at) >= ? ORDER BY start_at', [$gridEnd->format('Y-m-d') . ' 23:59:59', $gridStart->format('Y-m-d') . ' 00:00:00']);
$byDay = [];
foreach ($events as $ev) {
    $d = new DateTime(substr($ev['start_at'], 0, 10));
    $end = new DateTime(substr($ev['end_at'] ?: $ev['start_at'], 0, 10));
    for ($i = 0; $d <= $end && $i < 60; $d->modify('+1 day'), $i++) $byDay[$d->format('Y-m-d')][] = $ev;
}
$upcoming = rows('SELECT * FROM events WHERE COALESCE(end_at, start_at) >= ? ORDER BY start_at LIMIT 8', [now()]);
$sel = get('event') ? row('SELECT * FROM events WHERE id = ?', [(int)get('event')]) : null;
$edit = (get('edit') && can('events.manage')) ? row('SELECT * FROM events WHERE id = ?', [(int)get('edit')]) : null;
$prev = (clone $first)->modify('-1 month')->format('Y-m');
$next = (clone $first)->modify('+1 month')->format('Y-m');

function ev_time(array $ev): string
{
    if ($ev['all_day']) return 'Tüm gün';
    $s = date('H:i', strtotime($ev['start_at']));
    return $ev['end_at'] ? $s . '–' . date('H:i', strtotime($ev['end_at'])) : $s;
}

render_header('Etkinlik Takvimi', 'calendar');
?>
<div class="page-head">
  <div><h1>Etkinlik Takvimi</h1><p class="muted">Eğitim, tatbikat, toplantı ve görevler</p></div>
  <?php if (can('events.manage')): ?><a class="btn btn-primary" href="#event-form" data-open="event-form">+ Etkinlik ekle</a><?php endif; ?>
</div>
<?php foreach ($errors as $er): ?><div class="alert alert-error"><?= e($er) ?></div><?php endforeach; ?>

<?php if ($sel): ?>
<section class="card event-detail cat-<?= e($sel['category']) ?>">
  <span class="badge badge-dark"><?= e(EVENT_CATS[$sel['category']] ?? '') ?></span>
  <h2><?= e($sel['title']) ?></h2>
  <p><strong><?= fmt_date($sel['start_at']) ?><?= $sel['end_at'] && substr($sel['end_at'], 0, 10) !== substr($sel['start_at'], 0, 10) ? ' – ' . fmt_date($sel['end_at']) : '' ?></strong> · <?= e(ev_time($sel)) ?>
    <?= $sel['location'] ? ' · ' . e($sel['location']) : '' ?></p>
  <?php if ($sel['description']): ?><p><?= nl2br(e($sel['description'])) ?></p><?php endif; ?>
  <div class="actions">
    <a class="btn btn-sm" href="<?= e(url('calendar', ['ics' => $sel['id']])) ?>">Telefon takvimine ekle</a>
    <?php if (can('events.manage')): ?>
      <a class="btn btn-sm" href="<?= e(url('calendar', ['ym' => substr($sel['start_at'], 0, 7), 'edit' => $sel['id']])) ?>#event-form">Düzenle</a>
      <form method="post" class="inline" data-confirm="Etkinlik silinsin mi?"><?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $sel['id'] ?>"><button class="btn btn-sm btn-danger-ghost">Sil</button></form>
    <?php endif; ?>
  </div>
</section>
<?php endif; ?>

<div class="cal-layout">
<section class="card cal">
  <div class="cal-head">
    <a class="btn btn-sm btn-ghost" href="<?= e(url('calendar', ['ym' => $prev])) ?>" aria-label="Önceki ay">‹</a>
    <h2><?= TR_MONTHS[$mo] . ' ' . $y ?></h2>
    <a class="btn btn-sm btn-ghost" href="<?= e(url('calendar', ['ym' => $next])) ?>" aria-label="Sonraki ay">›</a>
    <a class="btn btn-sm" href="<?= e(url('calendar')) ?>">Bugün</a>
  </div>
  <div class="cal-grid">
    <?php foreach (TR_DAYS as $dn): ?><div class="cal-dow"><?= $dn ?></div><?php endforeach; ?>
    <?php for ($d = clone $gridStart, $i = 0; $i < 42; $d->modify('+1 day'), $i++):
        $key = $d->format('Y-m-d'); $evs = $byDay[$key] ?? []; ?>
      <div class="cal-day<?= (int)$d->format('n') !== $mo ? ' other' : '' ?><?= $key === today() ? ' today' : '' ?><?= $evs ? ' has' : '' ?>">
        <span class="cal-num"><?= $d->format('j') ?></span>
        <?php foreach (array_slice($evs, 0, 3) as $ev): ?>
          <a class="cal-ev cat-<?= e($ev['category']) ?>" href="<?= e(url('calendar', ['ym' => $ym, 'event' => $ev['id']])) ?>" title="<?= e($ev['title']) ?>"><?= e($ev['title']) ?></a>
        <?php endforeach; ?>
        <?php if (count($evs) > 3): ?><span class="cal-more">+<?= count($evs) - 3 ?></span><?php endif; ?>
      </div>
    <?php endfor; ?>
  </div>
  <div class="cal-legend"><?php foreach (EVENT_CATS as $k => $v): ?><span class="cat-<?= $k ?>"><i></i><?= e($v) ?></span><?php endforeach; ?></div>
</section>

<section class="card">
  <h2>Yaklaşan etkinlikler</h2>
  <?php if (!$upcoming): ?><p class="muted">Planlanmış etkinlik yok.</p><?php endif; ?>
  <ul class="ev-list">
  <?php foreach ($upcoming as $ev): $ts = strtotime($ev['start_at']); ?>
    <li><a href="<?= e(url('calendar', ['ym' => date('Y-m', $ts), 'event' => $ev['id']])) ?>" class="cat-<?= e($ev['category']) ?>">
      <span class="ev-date"><b><?= date('j', $ts) ?></b><?= mb_substr(TR_MONTHS[(int)date('n', $ts)], 0, 3) ?></span>
      <span><strong><?= e($ev['title']) ?></strong><br><span class="muted small"><?= e(ev_time($ev)) ?><?= $ev['location'] ? ' · ' . e($ev['location']) : '' ?></span></span>
    </a></li>
  <?php endforeach; ?>
  </ul>
</section>
</div>

<?php if (can('events.manage')): $f = $edit ?? []; ?>
<section class="card<?= $edit || $errors ? '' : ' collapsed' ?>" id="event-form">
  <h2><?= $edit ? 'Etkinliği düzenle' : 'Yeni etkinlik' ?></h2>
  <form method="post" class="form form-grid" action="<?= e(url('calendar')) ?>">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int)($f['id'] ?? 0) ?>">
    <label class="span-2">Başlık * <input name="title" required maxlength="200" value="<?= e($f['title'] ?? post('title')) ?>"></label>
    <label>Tür <select name="category"><?php foreach (EVENT_CATS as $k => $v): ?><option value="<?= $k ?>"<?= selected($f['category'] ?? '', $k) ?>><?= e($v) ?></option><?php endforeach; ?></select></label>
    <label>Yer <input name="location" maxlength="200" value="<?= e($f['location'] ?? '') ?>"></label>
    <label>Tarih * <input type="date" name="date" required value="<?= e(isset($f['start_at']) ? substr($f['start_at'], 0, 10) : '') ?>"></label>
    <label>Bitiş tarihi (çok günlü ise) <input type="date" name="end_date" value="<?= e(isset($f['end_at']) ? substr($f['end_at'], 0, 10) : '') ?>"></label>
    <label>Başlangıç saati <input type="time" name="start_time" value="<?= e(isset($f['start_at']) ? substr($f['start_at'], 11, 5) : '19:00') ?>"></label>
    <label>Bitiş saati <input type="time" name="end_time" value="<?= e(!empty($f['end_at']) ? substr($f['end_at'], 11, 5) : '') ?>"></label>
    <label class="check"><input type="checkbox" name="all_day" value="1"<?= checked($f['all_day'] ?? 0) ?>> Tüm gün</label>
    <?php if (can('notify.send')): ?><label class="check"><input type="checkbox" name="notify" value="1"<?= $edit ? '' : ' checked' ?>> Aktif üyelere anlık bildirim gönder</label><?php endif; ?>
    <label class="span-2">Açıklama <textarea name="description" rows="3" maxlength="3000"><?= e($f['description'] ?? '') ?></textarea></label>
    <button class="btn btn-primary">Kaydet</button>
  </form>
</section>
<?php endif; ?>
<?php render_footer();
