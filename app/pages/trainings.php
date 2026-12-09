<?php
require_perm('trainings.manage');
if (is_post()) {
    require_post_csrf();
    $id = (int)post('id');
    if (post('action') === 'delete') {
        if ((int)val('SELECT COUNT(*) FROM member_trainings WHERE training_id = ?', [$id]) > 0) {
            q('UPDATE trainings SET is_active = 0 WHERE id = ?', [$id]);
            flash('info', 'Bu eğitimi alan üyeler olduğu için silinmedi, pasife alındı.');
        } else {
            q('DELETE FROM trainings WHERE id = ?', [$id]);
            flash('success', 'Eğitim silindi.');
        }
        audit('catalog.training.delete', 'training', $id);
        redirect('trainings');
    }
    $data = [
        'name'            => mb_substr((string)post('name'), 0, 150),
        'category'        => mb_substr((string)post('category'), 0, 80) ?: null,
        'description'     => mb_substr((string)post('description'), 0, 1000) ?: null,
        'validity_months' => post('validity_months') !== '' ? max(0, (int)post('validity_months')) ?: null : null,
        'is_active'       => post('is_active', '1') ? 1 : 0,
    ];
    if ($data['name'] === '') { flash('error', 'Eğitim adı zorunlu.'); redirect('trainings'); }
    if ($id) update('trainings', $data, $id); else $id = insert('trainings', $data);
    audit('catalog.training.save', 'training', $id, $data['name']);
    flash('success', 'Eğitim kaydedildi.');
    redirect('trainings');
}
$list = rows('SELECT t.*, (SELECT COUNT(*) FROM member_trainings mt WHERE mt.training_id = t.id) AS cnt FROM trainings t ORDER BY t.is_active DESC, t.category, t.name');
$edit = get('edit') ? row('SELECT * FROM trainings WHERE id = ?', [(int)get('edit')]) : null;
render_header('Eğitim Kataloğu', 'trainings');
?>
<div class="page-head"><div><h1>Eğitim Kataloğu</h1><p class="muted">Üyelere atanabilecek eğitimler. Üyeye eğitim eklemek için üye kartını açın.</p></div></div>
<div class="grid-2 grid-wide-first">
<section class="card">
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Eğitim</th><th>Kategori</th><th>Geçerlilik</th><th class="num">Alan üye</th><th></th></tr></thead>
    <tbody><?php foreach ($list as $t): ?>
      <tr<?= $t['is_active'] ? '' : ' class="is-passive"' ?>>
        <td><strong><?= e($t['name']) ?></strong><?= $t['is_active'] ? '' : ' <span class="badge badge-gray">Pasif</span>' ?><?= $t['description'] ? '<br><span class="muted small">' . e($t['description']) . '</span>' : '' ?></td>
        <td><?= e($t['category'] ?: '—') ?></td>
        <td><?= $t['validity_months'] ? (int)$t['validity_months'] . ' ay' : 'Süresiz' ?></td>
        <td class="num"><a href="<?= e(url('members', ['training' => $t['id']])) ?>"><?= (int)$t['cnt'] ?></a></td>
        <td class="nowrap"><a class="btn btn-sm" href="<?= e(url('trainings', ['edit' => $t['id']])) ?>">Düzenle</a>
          <form method="post" class="inline" data-confirm="Eğitim silinsin mi?"><?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $t['id'] ?>"><button class="btn btn-sm btn-danger-ghost">Sil</button></form></td>
      </tr>
    <?php endforeach; ?></tbody>
  </table></div>
</section>
<section class="card">
  <h2><?= $edit ? 'Eğitimi düzenle' : 'Yeni eğitim' ?></h2>
  <form method="post" class="form">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int)($edit['id'] ?? 0) ?>">
    <label>Eğitim adı * <input name="name" required maxlength="150" value="<?= e($edit['name'] ?? '') ?>"></label>
    <label>Kategori <input name="category" maxlength="80" list="cats" value="<?= e($edit['category'] ?? '') ?>">
      <datalist id="cats"><?php foreach (array_unique(array_filter(array_column($list, 'category'))) as $c): ?><option value="<?= e($c) ?>"><?php endforeach; ?></datalist></label>
    <label>Geçerlilik süresi (ay) <input type="number" name="validity_months" min="0" max="240" value="<?= e($edit['validity_months'] ?? '') ?>"><small class="muted">Boş = süresiz</small></label>
    <label>Açıklama <textarea name="description" rows="2" maxlength="1000"><?= e($edit['description'] ?? '') ?></textarea></label>
    <label class="check"><input type="hidden" name="is_active" value="0"><input type="checkbox" name="is_active" value="1"<?= checked($edit['is_active'] ?? 1) ?>> Aktif</label>
    <button class="btn btn-primary">Kaydet</button>
    <?php if ($edit): ?><a class="btn btn-ghost" href="<?= e(url('trainings')) ?>">Vazgeç</a><?php endif; ?>
  </form>
</section>
</div>
<?php render_footer();
