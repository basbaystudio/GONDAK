<?php
declare(strict_types=1);

const ALLOWED_MIME = [
    'application/pdf' => 'pdf',
    'image/jpeg'      => 'jpg',
    'image/png'       => 'png',
    'image/webp'      => 'webp',
    'image/heic'      => 'heic',
    'application/msword' => 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
];

function storage_dir(string $sub): string
{
    $dir = rtrim((string)cfg('storage_path'), '/') . '/' . $sub;
    if (!is_dir($dir)) mkdir($dir, 0750, true);
    return $dir;
}

/** Yüklenen dosyayı doğrular; hata mesajı ya da null döner */
function upload_error(?array $f, array $allowed): ?string
{
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return 'Dosya seçilmedi.';
    if ($f['error'] !== UPLOAD_ERR_OK) return 'Dosya yüklenemedi (kod ' . (int)$f['error'] . '). Dosya çok büyük olabilir.';
    if ($f['size'] > (int)cfg('max_upload')) return 'Dosya en fazla ' . round(cfg('max_upload') / 1048576) . ' MB olabilir.';
    if (!is_uploaded_file($f['tmp_name'])) return 'Geçersiz yükleme.';
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset($allowed[$mime])) return 'Bu dosya türü desteklenmiyor. (PDF, JPG, PNG, WEBP, DOC/DOCX)';
    return null;
}

/** Belgeyi depolar ve documents tablosuna ekler */
function store_document(array $f, int $memberId, string $category, string $title, ?string $expiry = null): int
{
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $name = bin2hex(random_bytes(16)) . '.' . ALLOWED_MIME[$mime];
    $dest = storage_dir('documents') . '/' . $name;
    if (!move_uploaded_file($f['tmp_name'], $dest)) throw new RuntimeException('Dosya kaydedilemedi.');
    chmod($dest, 0640);
    $orig = mb_substr(preg_replace('/[^\p{L}\p{N}._ -]+/u', '_', basename((string)$f['name'])), 0, 200);
    return insert('documents', [
        'member_id'     => $memberId,
        'category'      => isset(DOC_CATEGORIES[$category]) ? $category : 'diger',
        'title'         => mb_substr($title !== '' ? $title : $orig, 0, 200),
        'stored_name'   => $name,
        'original_name' => $orig,
        'mime'          => $mime,
        'size'          => (int)$f['size'],
        'expiry_date'   => $expiry,
        'uploaded_by'   => current_user()['id'] ?? null,
        'created_at'    => now(),
    ]);
}

function delete_document(int $docId): void
{
    $d = row('SELECT * FROM documents WHERE id = ?', [$docId]);
    if (!$d) return;
    $path = storage_dir('documents') . '/' . basename($d['stored_name']);
    if (is_file($path)) unlink($path);
    q('DELETE FROM documents WHERE id = ?', [$docId]);
    q('UPDATE member_trainings SET document_id = NULL WHERE document_id = ?', [$docId]);
    q('UPDATE member_agreements SET document_id = NULL WHERE document_id = ?', [$docId]);
}

/** Fotoğrafı yeniden boyutlandırıp JPEG olarak kaydeder (EXIF/konum bilgisi silinir) */
function store_photo(array $f, int $memberId): string
{
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $src = match ($mime) {
        'image/jpeg' => imagecreatefromjpeg($f['tmp_name']),
        'image/png'  => imagecreatefrompng($f['tmp_name']),
        'image/webp' => imagecreatefromwebp($f['tmp_name']),
        default      => false,
    };
    if (!$src) throw new RuntimeException('Fotoğraf okunamadı. JPG, PNG veya WEBP yükleyin.');

    // Telefon fotoğraflarında yönü düzelt
    if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
        $exif = @exif_read_data($f['tmp_name']);
        $o = (int)($exif['Orientation'] ?? 1);
        if ($o === 3) $src = imagerotate($src, 180, 0);
        if ($o === 6) $src = imagerotate($src, -90, 0);
        if ($o === 8) $src = imagerotate($src, 90, 0);
    }
    $w = imagesx($src); $h = imagesy($src);
    $s = min($w, $h);
    $size = min(600, $s);
    $dst = imagecreatetruecolor($size, $size);
    imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255));
    imagecopyresampled($dst, $src, 0, 0, (int)(($w - $s) / 2), (int)(($h - $s) / 2), $size, $size, $s, $s);
    $name = 'm' . $memberId . '_' . bin2hex(random_bytes(6)) . '.jpg';
    imagejpeg($dst, storage_dir('photos') . '/' . $name, 85);
    imagedestroy($src); imagedestroy($dst);

    $old = val('SELECT photo FROM members WHERE id = ?', [$memberId]);
    if ($old && is_file(storage_dir('photos') . '/' . basename($old))) unlink(storage_dir('photos') . '/' . basename($old));
    return $name;
}

function human_size(int $b): string
{
    if ($b < 1024) return $b . ' B';
    if ($b < 1048576) return round($b / 1024) . ' KB';
    return round($b / 1048576, 1) . ' MB';
}
