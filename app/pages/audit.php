<?php
require_perm('audit.view');
$page = max(1, (int)get('page', '1'));
$per = 50;
$total = (int)val('SELECT COUNT(*) FROM audit_log');
$list = rows('SELECT a.*, m.first_name, m.last_name, t.first_name AS tf, t.last_name AS tl FROM audit_log a
    LEFT JOIN members m ON m.id = a.actor_id
    LEFT JOIN members t ON a.entity = \'member\' AND t.id = a.entity_id
    ORDER BY a.id DESC LIMIT ' . $per . ' OFFSET ' . (($page - 1) * $per));
render_header('İşlem Kayıtları', 'audit');
?>
<div class="page-head"><div><h1>İşlem Kayıtları</h1><p class="muted">Kim, ne zaman, hangi işlemi yaptı (KVKK erişim kaydı). Toplam <?= $total ?> kayıt.</p></div></div>
<section class="card">
  <div class="table-wrap"><table class="table table-compact">
    <thead><tr><th>Zaman</th><th>Kişi</th><th>İşlem</th><th>İlgili</th><th>Detay</th><th>IP</th></tr></thead>
    <tbody><?php foreach ($list as $a): ?>
      <tr><td class="nowrap"><?= fmt_datetime($a['created_at']) ?></td>
        <td><?= e(trim(($a['first_name'] ?? '') . ' ' . ($a['last_name'] ?? '')) ?: '—') ?></td>
        <td><code><?= e($a['action']) ?></code></td>
        <td><?= $a['tf'] ? '<a href="' . e(url('member', ['id' => $a['entity_id']])) . '">' . e($a['tf'] . ' ' . $a['tl']) . '</a>' : e($a['entity'] . ($a['entity_id'] ? ' #' . $a['entity_id'] : '')) ?></td>
        <td class="small"><?= e($a['details']) ?></td><td class="small muted"><?= e($a['ip']) ?></td></tr>
    <?php endforeach; ?></tbody>
  </table></div>
  <div class="pager">
    <?php if ($page > 1): ?><a class="btn btn-sm" href="<?= e(url('audit', ['page' => $page - 1])) ?>">‹ Yeni</a><?php endif; ?>
    <span class="muted">Sayfa <?= $page ?> / <?= max(1, (int)ceil($total / $per)) ?></span>
    <?php if ($page * $per < $total): ?><a class="btn btn-sm" href="<?= e(url('audit', ['page' => $page + 1])) ?>">Eski ›</a><?php endif; ?>
  </div>
</section>
<?php render_footer();
