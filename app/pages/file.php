<?php
$d = row('SELECT * FROM documents WHERE id = ?', [(int)get('id')]);
if (!$d) abort(404, 'Belge bulunamadı.');
if (!can_view_docs((int)$d['member_id'])) abort(403, 'Bu belgeyi görüntüleme yetkiniz yok.');
$path = storage_dir('documents') . '/' . basename($d['stored_name']);
if (!is_file($path)) abort(404, 'Dosya bulunamadı.');
audit('document.view', 'member', (int)$d['member_id'], $d['title']);

$inline = !get('dl') && in_array($d['mime'], ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], true);
header_remove('Content-Security-Policy');
header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; plugin-types application/pdf; sandbox");
header('Content-Type: ' . $d['mime']);
header('Content-Length: ' . filesize($path));
header('Cache-Control: private, no-store');
header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . "; filename*=UTF-8''" . rawurlencode($d['original_name']));
readfile($path);
exit;
