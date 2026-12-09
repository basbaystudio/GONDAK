<?php
$id = (int)get('id');
if (!can_view_member($id)) { http_response_code(403); exit; }
$p = val('SELECT photo FROM members WHERE id = ?', [$id]);
$path = $p ? storage_dir('photos') . '/' . basename($p) : '';
if (!$path || !is_file($path)) { http_response_code(404); exit; }
header('Content-Type: image/jpeg');
header('Content-Length: ' . filesize($path));
header('Cache-Control: private, max-age=86400');
readfile($path);
exit;
