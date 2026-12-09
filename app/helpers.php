<?php
declare(strict_types=1);

function cfg(string $key, $default = null)
{
    $v = $GLOBALS['CONFIG'];
    foreach (explode('.', $key) as $k) {
        if (!is_array($v) || !array_key_exists($k, $v)) return $default;
        $v = $v[$k];
    }
    return $v;
}

function e($s): string
{
    return htmlspecialchars((string)($s ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function base(): string
{
    return rtrim((string)cfg('base_url', ''), '/');
}

function url(string $route = '', array $params = []): string
{
    $q = $route !== '' ? ['r' => $route] + $params : $params;
    return base() . '/' . ($q ? '?' . http_build_query($q) : '');
}

function asset(string $path): string
{
    $file = APP_ROOT . '/assets/' . $path;
    $v = is_file($file) ? (string)filemtime($file) : APP_VERSION;
    return base() . '/assets/' . $path . '?v=' . $v;
}

function redirect(string $route = '', array $params = []): void
{
    header('Location: ' . url($route, $params));
    exit;
}

function flash(string $type, string $msg): void
{
    $_SESSION['flash'][] = [$type, $msg];
}

function take_flashes(): array
{
    $f = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    return $f;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(csrf_token()) . '">';
}

function is_post(): bool
{
    return ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
}

function require_post_csrf(): void
{
    if (!is_post()) {
        http_response_code(405);
        exit('Yöntem desteklenmiyor');
    }
    $t = $_POST['_csrf'] ?? '';
    if (!is_string($t) || !hash_equals(csrf_token(), $t)) {
        http_response_code(400);
        exit('Güvenlik doğrulaması başarısız (CSRF). Sayfayı yenileyip tekrar deneyin.');
    }
}

function post(string $k, $default = '')
{
    $v = $_POST[$k] ?? $default;
    return is_string($v) ? trim($v) : $v;
}

function get(string $k, $default = '')
{
    $v = $_GET[$k] ?? $default;
    return is_string($v) ? trim($v) : $default;
}

function now(): string
{
    return date('Y-m-d H:i:s');
}

function today(): string
{
    return date('Y-m-d');
}

/** Boş ya da geçerli Y-m-d tarih döndürür */
function clean_date(?string $d): ?string
{
    $d = trim((string)$d);
    if ($d === '') return null;
    $dt = DateTime::createFromFormat('!Y-m-d', $d);
    return ($dt && $dt->format('Y-m-d') === $d) ? $d : null;
}

function fmt_date(?string $d): string
{
    if (!$d) return '—';
    $ts = strtotime($d);
    return $ts ? date('d.m.Y', $ts) : e($d);
}

function fmt_datetime(?string $d): string
{
    if (!$d) return '—';
    $ts = strtotime($d);
    return $ts ? date('d.m.Y H:i', $ts) : e($d);
}

function days_until(?string $d): ?int
{
    if (!$d) return null;
    $a = new DateTime(today());
    $b = DateTime::createFromFormat('!Y-m-d', substr($d, 0, 10));
    if (!$b) return null;
    return (int)$a->diff($b)->format('%r%a');
}

/** Süre bitiş rozetini HTML olarak döndürür */
function expiry_badge(?string $d): string
{
    if (!$d) return '';
    $n = days_until($d);
    if ($n === null) return '';
    if ($n < 0) return '<span class="badge badge-red">Süresi doldu</span>';
    if ($n <= (int)cfg('expiry_warning_days', 60)) return '<span class="badge badge-amber">' . $n . ' gün kaldı</span>';
    return '<span class="badge badge-green">Geçerli</span>';
}

/** T.C. Kimlik No algoritma doğrulaması */
function valid_tc(string $tc): bool
{
    if (!preg_match('/^[1-9][0-9]{10}$/', $tc)) return false;
    $d = array_map('intval', str_split($tc));
    $odd = $d[0] + $d[2] + $d[4] + $d[6] + $d[8];
    $even = $d[1] + $d[3] + $d[5] + $d[7];
    $d10 = (($odd * 7) - $even) % 10;
    if ($d10 < 0) $d10 += 10;
    if ($d10 !== $d[9]) return false;
    return (array_sum(array_slice($d, 0, 10)) % 10) === $d[10];
}

function mask_tc(?string $tc): string
{
    if (!$tc) return '—';
    return substr($tc, 0, 3) . '******' . substr($tc, -2);
}

const BLOOD_TYPES = ['0 Rh+', '0 Rh-', 'A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-'];

const DOC_CATEGORIES = [
    'kimlik'      => 'Kimlik / Nüfus',
    'sertifika'   => 'Eğitim Sertifikası',
    'ilkyardim'   => 'İlk Yardım Belgesi',
    'telsiz'      => 'Telsiz Belgesi',
    'afad'        => 'AFAD Akreditasyon',
    'saglik'      => 'Sağlık Raporu',
    'sozlesme'    => 'Sözleşme',
    'feragatname' => 'Feragatname',
    'diger'       => 'Diğer',
];

function selected($a, $b): string
{
    return (string)$a === (string)$b ? ' selected' : '';
}

function checked($v): string
{
    return $v ? ' checked' : '';
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

function random_password(int $len = 10): string
{
    $chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $out = '';
    for ($i = 0; $i < $len; $i++) $out .= $chars[random_int(0, strlen($chars) - 1)];
    return $out;
}

/** Türkçe karakterleri sadeleştirip kullanıcı adı üretir */
function slug_username(string $first, string $last): string
{
    $map = ['ç'=>'c','Ç'=>'c','ğ'=>'g','Ğ'=>'g','ı'=>'i','I'=>'i','İ'=>'i','ö'=>'o','Ö'=>'o','ş'=>'s','Ş'=>'s','ü'=>'u','Ü'=>'u'];
    $s = strtr($first . '.' . $last, $map);
    $s = strtolower($s);
    $s = preg_replace('/[^a-z0-9.]+/', '', $s);
    return trim((string)$s, '.') ?: 'uye';
}

function abort(int $code, string $msg): void
{
    http_response_code($code);
    render_header('Hata');
    echo '<div class="card"><h2>' . $code . '</h2><p>' . e($msg) . '</p><p><a class="btn" href="' . e(url()) . '">Ana sayfa</a></p></div>';
    render_footer();
    exit;
}
