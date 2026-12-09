<?php
require_perm('documents.manage');
if (is_post()) {
    require_post_csrf();
    $id = (int)post('id');
    if (post('action') === 'delete') {
        if ((int)val('SELECT COUNT(*) FROM member_agreements WHERE agreement_id = ?', [$id]) > 0) {
            q('UPDATE agreements SET is_active = 0 WHERE id = ?', [$id]);
            flash('info', 'İmzalayan üyeler olduğu için silinmedi, pasife alındı.');
        } else {
            q('DELETE FROM agreements WHERE id = ?', [$id]);
            flash('success', 'Silindi.');
        }
        audit('catalog.agreement.delete', 'agreement', $id);
        redirect('agreements');
    }
    $data = [
        'title'       => mb_substr((string)post('title'), 0, 200),
        'kind'        => post('kind') === 'feragatname' ? 'feragatname' : 'sozlesme',
        'version'     => mb_substr((string)post('version'), 0, 20) ?: null,
        'description' => mb_substr((string)post('description'), 0, 2000) ?: null,
        'is_required' => post('is_required') ? 1 : 0,
        'is_active'   => post('is_active') ? 1 : 0,
    ];
    if ($data['title'] === '') { flash('error', 'Başlık zorunlu.'); redirect('agreements'); }
    if ($id) update('agreements', $data, $id); else { $data['created_at'] = now(); $id = insert('agreements', $data); }
    audit('catalog.agreement.save', 'agreement', $id, $data['title']);
    flash('success', 'Kaydedildi.');
    redirect('agreements');
}
$active = (int)val("SELECT COUNT(*) FROM members WHERE status = 'aktif' AND system_account = 0");
$list = rows("SELECT a.*, (SELECT COUNT(*) FROM member_agreements ma JOIN members m ON m.id = ma.member_id WHERE ma.agreement_id = a.id AND m.status = 'aktif') AS signed FROM agreements a ORDER BY a.is_active DESC, a.kind, a.title");
$edit = get('edit') ? row('SELECT * FROM agreements WHERE id = ?', [(int)get('edit')]) : null;
render_header('Sözleşmeler & Feragatnameler', 'agreements');
?>
<div class="page-head"><div><h1>Sözleşmeler & Feragatnameler</h1><p class="muted">Üyelerin imzalaması gereken belgeler. İmza kaydı üye kartından girilir.</p></div></div>
<div class="grid-2 grid-wide-first">
<section class="card">
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Belge</th><th>Tür</th><th>İmzalayan (aktif)</th><th></th></tr></thead>
    <tbody><?php foreach ($list as $a): ?>
      <tr<?= $a['is_active'] ? '' : ' class="is-passive"' ?>>
        <td><strong><?= e($a['title']) ?></strong><?= $a['version'] ? ' <span class="muted small">v' . e($a['version']) . '</span>' : '' ?>
          <?= $a['is_required'] ? '<span class="badge badge-red">Zorunlu</span>' : '' ?><?= $a['is_active'] ? '' : ' <span class="badge badge-gray">Pasif</span>' ?></td>
        <td><?= $a['kind'] === 'feragatname' ? 'Feragatname' : 'Sözleşme' ?></td>
        <td><?= (int)$a['signed'] ?> / <?= $active ?></td>
        <td class="nowrap"><a class="btn btn-sm" href="<?= e(url('agreements', ['edit' => $a['id']])) ?>">Düzenle</a>
          <form method="post" class="inline" data-confirm="Silinsin mi?"><?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $a['id'] ?>"><button class="btn btn-sm btn-danger-ghost">Sil</button></form></td>
      </tr>
    <?php endforeach; ?></tbody>
  </table></div>
</section>
<section class="card">
  <h2><?= $edit ? 'Düzenle' : 'Yeni sözleşme / feragatname' ?></h2>
  <form method="post" class="form">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int)($edit['id'] ?? 0) ?>">
    <label>Başlık * <input name="title" required maxlength="200" value="<?= e($edit['title'] ?? '') ?>"></label>
    <label>Tür <select name="kind"><option value="sozlesme"<?= selected($edit['kind'] ?? '', 'sozlesme') ?>>Sözleşme</option><option value="feragatname"<?= selected($edit['kind'] ?? '', 'feragatname') ?>>Feragatname</option></select></label>
    <label>Sürüm <input name="version" maxlength="20" value="<?= e($edit['version'] ?? '') ?>" placeholder="2026.1"></label>
    <label>Açıklama <textarea name="description" rows="2" maxlength="2000"><?= e($edit['description'] ?? '') ?></textarea></label>
    <label class="check"><input type="checkbox" name="is_required" value="1"<?= checked($edit['is_required'] ?? 1) ?>> Tüm aktif üyeler için zorunlu</label>
    <label class="check"><input type="checkbox" name="is_active" value="1"<?= checked($edit['is_active'] ?? 1) ?>> Aktif</label>
    <button class="btn btn-primary">Kaydet</button>
  </form>
</section>
</div>
<?php render_footer();
