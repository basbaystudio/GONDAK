<?php
require_post_csrf();
require_perm('trainings.manage');
$memberId = (int)post('member_id');
if (!val('SELECT id FROM members WHERE id = ?', [$memberId])) abort(404, 'Üye bulunamadı.');

if (post('action') === 'delete') {
    $t = row('SELECT * FROM member_trainings WHERE id = ? AND member_id = ?', [(int)post('id'), $memberId]);
    if ($t) {
        q('DELETE FROM member_trainings WHERE id = ?', [$t['id']]);
        audit('training.remove', 'member', $memberId, 'eğitim #' . $t['training_id']);
        flash('success', 'Eğitim kaydı silindi.');
    }
    redirect('member', ['id' => $memberId]);
}

$tr = row('SELECT * FROM trainings WHERE id = ?', [(int)post('training_id')]);
$done = clean_date(post('completed_date'));
if (!$tr || !$done) { flash('error', 'Eğitim ve tamamlanma tarihi zorunlu.'); redirect('member', ['id' => $memberId]); }
$exp = clean_date(post('expiry_date'));
if (!$exp && $tr['validity_months']) $exp = date('Y-m-d', strtotime($done . ' +' . (int)$tr['validity_months'] . ' months'));

$docId = null;
$f = $_FILES['file'] ?? null;
if ($f && ($f['error'] ?? 4) !== UPLOAD_ERR_NO_FILE) {
    if ($err = upload_error($f, ALLOWED_MIME)) { flash('error', $err); redirect('member', ['id' => $memberId]); }
    $docId = store_document($f, $memberId, 'sertifika', $tr['name'] . ' sertifikası', $exp);
}
insert('member_trainings', [
    'member_id'      => $memberId,
    'training_id'    => (int)$tr['id'],
    'completed_date' => $done,
    'expiry_date'    => $exp,
    'provider'       => mb_substr((string)post('provider'), 0, 150) ?: null,
    'hours'          => post('hours') !== '' ? max(0, (int)post('hours')) : null,
    'certificate_no' => mb_substr((string)post('certificate_no'), 0, 80) ?: null,
    'document_id'    => $docId,
    'notes'          => mb_substr((string)post('notes'), 0, 500) ?: null,
    'created_by'     => current_user()['id'],
    'created_at'     => now(),
]);
audit('training.add', 'member', $memberId, $tr['name']);
flash('success', 'Eğitim eklendi.');
redirect('member', ['id' => $memberId]);
