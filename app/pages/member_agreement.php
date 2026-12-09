<?php
require_post_csrf();
require_perm('documents.manage');
$memberId = (int)post('member_id');
if (!val('SELECT id FROM members WHERE id = ?', [$memberId])) abort(404, 'Üye bulunamadı.');

if (post('action') === 'delete') {
    $ma = row('SELECT * FROM member_agreements WHERE id = ? AND member_id = ?', [(int)post('id'), $memberId]);
    if ($ma) {
        q('DELETE FROM member_agreements WHERE id = ?', [$ma['id']]);
        audit('agreement.unsign', 'member', $memberId, 'sözleşme #' . $ma['agreement_id']);
        flash('success', 'İmza kaydı kaldırıldı (yüklenen belge, Belgeler bölümünde duruyor).');
    }
    redirect('member', ['id' => $memberId]);
}

$a = row('SELECT * FROM agreements WHERE id = ?', [(int)post('agreement_id')]);
$date = clean_date(post('signed_date'));
if (!$a || !$date) { flash('error', 'Sözleşme ve imza tarihi zorunlu.'); redirect('member', ['id' => $memberId]); }
if (val('SELECT id FROM member_agreements WHERE member_id = ? AND agreement_id = ?', [$memberId, $a['id']])) {
    flash('error', 'Bu sözleşme için zaten imza kaydı var.'); redirect('member', ['id' => $memberId]);
}
$docId = null;
$f = $_FILES['file'] ?? null;
if ($f && ($f['error'] ?? 4) !== UPLOAD_ERR_NO_FILE) {
    if ($err = upload_error($f, ALLOWED_MIME)) { flash('error', $err); redirect('member', ['id' => $memberId]); }
    $docId = store_document($f, $memberId, $a['kind'] === 'feragatname' ? 'feragatname' : 'sozlesme', $a['title'] . ($a['version'] ? ' v' . $a['version'] : '') . ' (imzalı)');
}
insert('member_agreements', [
    'member_id'    => $memberId,
    'agreement_id' => (int)$a['id'],
    'signed_date'  => $date,
    'document_id'  => $docId,
    'notes'        => mb_substr((string)post('notes'), 0, 250) ?: null,
    'recorded_by'  => current_user()['id'],
    'created_at'   => now(),
]);
audit('agreement.sign', 'member', $memberId, $a['title']);
flash('success', 'İmza kaydı eklendi.');
redirect('member', ['id' => $memberId]);
