<?php
require_post_csrf();
require_perm('members.delete');
$id = (int)post('id');
$m = row('SELECT * FROM members WHERE id = ?', [$id]);
if (!$m) abort(404, 'Üye bulunamadı.');
if ($id === (int)current_user()['id']) abort(400, 'Kendi kaydınızı silemezsiniz.');
if ($m['system_account']) abort(400, 'Sistem yöneticisi hesabı silinemez.');

foreach (rows('SELECT id FROM documents WHERE member_id = ?', [$id]) as $d) delete_document((int)$d['id']);
if ($m['photo']) @unlink(storage_dir('photos') . '/' . basename($m['photo']));
foreach (['member_trainings', 'member_agreements', 'member_roles', 'attendance'] as $t) q("DELETE FROM $t WHERE member_id = ?", [$id]);
q('DELETE FROM members WHERE id = ?', [$id]);
audit('member.delete', 'member', $id, $m['first_name'] . ' ' . $m['last_name']);
flash('success', 'Üye kaydı kalıcı olarak silindi.');
redirect('members');
