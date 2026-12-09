<?php
require_perm('export');
$sens = can('members.sensitive');
$list = rows('SELECT * FROM members WHERE system_account = 0 ORDER BY first_name, last_name');
$tr = [];
foreach (rows('SELECT mt.member_id, t.name FROM member_trainings mt JOIN trainings t ON t.id = mt.training_id') as $r) $tr[$r['member_id']][] = $r['name'];
audit('export.csv', 'member', null, count($list) . ' kayıt' . ($sens ? ' (hassas dahil)' : ''));

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="gondak-uyeler-' . date('Ymd') . '.csv"');
header('Cache-Control: no-store');
$out = fopen('php://output', 'w');
fwrite($out, "\xEF\xBB\xBF"); // Excel için UTF-8 BOM
$cols = ['Üye No', 'Ad', 'Soyad', 'Telefon', 'E-posta', 'Katılım Tarihi', 'Durum', 'Operasyonel', 'Ekip', 'AFAD', 'AFAD Bitiş', 'İlk Yardım', 'İlk Yardım Bitiş', 'Telsiz', 'Telsiz Bitiş', 'Eğitimler'];
if ($sens) array_push($cols, 'TC Kimlik No', 'Doğum Tarihi', 'Kan Grubu', 'İlaçlar', 'Alerjiler', 'Acil Kişi', 'Acil Tel');
fputcsv($out, $cols, ';');
$safe = fn($v) => (is_string($v) && $v !== '' && strpbrk($v[0], '=+-@') !== false) ? "'" . $v : $v; // CSV formül enjeksiyonu önlemi
foreach ($list as $m) {
    $row = [$m['member_no'], $m['first_name'], $m['last_name'], $m['phone'], $m['email'], $m['join_date'], $m['status'], $m['is_operational'] ? 'Evet' : 'Hayır', $m['team'],
        $m['afad_accredited'] ? 'Evet' : 'Hayır', $m['afad_expiry'], $m['first_aid'] ? 'Evet' : 'Hayır', $m['first_aid_expiry'], $m['radio'] ? 'Evet' : 'Hayır', $m['radio_expiry'],
        implode(', ', $tr[$m['id']] ?? [])];
    if ($sens) array_push($row, dec($m['tc_enc']), $m['birth_date'], $m['blood_type'], dec($m['medications_enc']), dec($m['allergies_enc']), $m['emergency_name'], $m['emergency_phone']);
    fputcsv($out, array_map($safe, $row), ';');
}
exit;
