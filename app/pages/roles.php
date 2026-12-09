<?php
require_perm('roles.manage');
$me = current_user();
if (is_post()) {
    require_post_csrf();
    $id = (int)post('id');
    $role = $id ? row('SELECT * FROM roles WHERE id = ?', [$id]) : null;
    if ($role && $role['is_system']) { flash('error', 'Sistem Yöneticisi rolü değiştirilemez.'); redirect('roles'); }
    if (post('action') === 'delete' && $role) {
        q('DELETE FROM member_roles WHERE role_id = ?', [$id]);
        q('DELETE FROM roles WHERE id = ?', [$id]);
        audit('role.delete', 'role', $id, $role['name']);
        flash('success', 'Rol silindi.');
        redirect('roles');
    }
    $perms = array_values(array_intersect(array_keys(PERMISSIONS), (array)($_POST['perms'] ?? [])));
    $data = ['name' => mb_substr((string)post('name'), 0, 80), 'description' => mb_substr((string)post('description'), 0, 255) ?: null, 'permissions' => json_encode($perms)];
    if ($data['name'] === '') { flash('error', 'Rol adı zorunlu.'); redirect('roles'); }
    if ($role) update('roles', $data, $id); else $id = insert('roles', $data + ['is_system' => 0]);
    audit('role.save', 'role', $id, $data['name'] . ': ' . implode(', ', $perms));
    flash('success', 'Rol kaydedildi.');
    redirect('roles');
}
$roles = rows('SELECT r.*, (SELECT COUNT(*) FROM member_roles mr WHERE mr.role_id = r.id) AS cnt FROM roles r ORDER BY r.is_system DESC, r.name');
$edit = get('edit') ? row('SELECT * FROM roles WHERE id = ? AND is_system = 0', [(int)get('edit')]) : null;
$editPerms = $edit ? (array)json_decode($edit['permissions'], true) : [];
render_header('Roller & Yetkiler', 'roles');
?>
<div class="page-head"><div><h1>Roller & Yetkiler</h1><p class="muted">Üyelere rol atamak için üye kartında “Giriş & Roller” bölümünü kullanın.</p></div></div>
<div class="grid-2 grid-wide-first">
<section>
  <?php foreach ($roles as $r): $p = (array)json_decode($r['permissions'], true); ?>
  <div class="card role-card">
    <div class="card-head">
      <h2><?= e($r['name']) ?> <span class="count"><?= (int)$r['cnt'] ?> üye</span></h2>
      <?php if (!$r['is_system']): ?><div class="actions">
        <a class="btn btn-sm" href="<?= e(url('roles', ['edit' => $r['id']])) ?>">Düzenle</a>
        <form method="post" class="inline" data-confirm="Rol silinsin mi? Üyelerden de kaldırılır."><?= csrf_field() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $r['id'] ?>"><button class="btn btn-sm btn-danger-ghost">Sil</button></form>
      </div><?php else: ?><span class="badge badge-yellow">Tam yetki · korumalı</span><?php endif; ?>
    </div>
    <p class="muted small"><?= e($r['description']) ?></p>
    <p class="tags"><?php foreach ($r['is_system'] ? array_keys(PERMISSIONS) : $p as $k): if (isset(PERMISSIONS[$k])): ?><span class="chip" title="<?= e(PERMISSIONS[$k]) ?>"><?= e($k) ?></span><?php endif; endforeach; ?></p>
  </div>
  <?php endforeach; ?>
</section>
<section class="card">
  <h2><?= $edit ? 'Rolü düzenle' : 'Yeni rol' ?></h2>
  <form method="post" class="form">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int)($edit['id'] ?? 0) ?>">
    <label>Rol adı * <input name="name" required maxlength="80" value="<?= e($edit['name'] ?? '') ?>"></label>
    <label>Açıklama <input name="description" maxlength="255" value="<?= e($edit['description'] ?? '') ?>"></label>
    <fieldset><legend>Yetkiler</legend>
      <?php foreach (PERMISSIONS as $k => $label): ?>
        <label class="check"><input type="checkbox" name="perms[]" value="<?= $k ?>"<?= checked(in_array($k, $editPerms, true)) ?>> <span><?= e($label) ?></span></label>
      <?php endforeach; ?>
    </fieldset>
    <button class="btn btn-primary">Kaydet</button>
    <?php if ($edit): ?><a class="btn btn-ghost" href="<?= e(url('roles')) ?>">Vazgeç</a><?php endif; ?>
  </form>
</section>
</div>
<?php render_footer();
