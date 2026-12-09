<?php
require_post_csrf();
require_perm('documents.manage');
$memberId = (int)post('member_id');
if (!val('SELECT id FROM members WHERE id = ?', [$memberId])) abort(404, 'Üye bulunamadı.');

if (post('action') === 'delete') {
    $d = row('SELECT * FROM documents WHERE id = ? AND member_id = ?', [(int)post('id'), $memberId]);
    if ($d) {
        delete_document((int)$d['id']);
        audit('document.delete', 'member', $memberId, $d['title']);
        flash('success', 'Belge silindi.');
    }
    redirect('member', ['id' => $memberId]);
}

$f = $_FILES['file'] ?? null;
if ($err = upload_error($f, ALLOWED_MIME)) { flash('error', $err); redirect('member', ['id' => $memberId]); }
$title = mb_substr((string)post('title'), 0, 200);
$docId = store_document($f, $memberId, (string)post('category'), $title, clean_date(post('expiry_date')));
audit('document.upload', 'member', $memberId, $title ?: (string)$f['name']);
flash('success', 'Belge yüklendi.');
redirect('member', ['id' => $memberId]);
