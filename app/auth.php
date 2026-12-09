<?php
declare(strict_types=1);

/** Sistemdeki tüm yetkiler */
const PERMISSIONS = [
    'members.view'      => 'Üye listesini ve üye kartlarını görüntüleme',
    'members.sensitive' => 'Hassas bilgileri görme (TC, sağlık, ilaç/alerji, acil durum kişisi)',
    'members.edit'      => 'Üye ekleme / düzenleme (kişisel, üyelik, durum, lisans bilgileri)',
    'members.delete'    => 'Üye kaydını kalıcı silme',
    'trainings.manage'  => 'Eğitim kataloğu ve üyelerin aldığı eğitimleri yönetme',
    'documents.view'    => 'Üye belgelerini, sözleşme ve feragatnameleri görüntüleme',
    'documents.manage'  => 'Belge yükleme / silme, sözleşme ve feragatname kaydı',
    'accounts.manage'   => 'Üyelere giriş bilgisi tanımlama, şifre sıfırlama',
    'attendance.manage' => 'Toplantı yoklaması alma ve katılım istatistiklerini görme',
    'events.manage'     => 'Etkinlik takvimine etkinlik ekleme / düzenleme',
    'notify.send'       => 'Üyelerin telefonlarına anlık bildirim gönderme',
    'roles.manage'      => 'Rol ve yetki tanımlama, üyelere rol atama',
    'audit.view'        => 'İşlem kayıtlarını (log) görüntüleme',
    'export'            => 'Üye listesini CSV olarak dışa aktarma',
];

/** Kurulumda oluşturulan varsayılan roller (panelden değiştirilebilir) */
function default_roles(): array
{
    $all = array_keys(PERMISSIONS);
    return [
        ['Sistem Yöneticisi', 'Tam yetki. Bu rol kısıtlanamaz ve silinemez.', $all, 1],
        ['Sosyal Medya', 'Panel yönetimi, rol/yetki tanımlama ve toplantı yoklaması', $all, 0],
        ['Dernek Başkanı', 'Tüm üye bilgilerini, belgeleri ve kayıtları görüntüler',
            ['members.view', 'members.sensitive', 'documents.view', 'audit.view', 'export'], 0],
        ['Eğitim Birimi', 'Üye bilgilerini, eğitimleri ve belgeleri günceller; üyelere giriş bilgisi tanımlar',
            ['members.view', 'members.sensitive', 'members.edit', 'trainings.manage', 'documents.view', 'documents.manage', 'accounts.manage', 'events.manage', 'export'], 0],
        ['Lojistik', 'Operasyon hazırlığı için üye ve sağlık bilgilerini görüntüler',
            ['members.view', 'members.sensitive'], 0],
    ];
}

function current_user(): ?array
{
    static $cache = false;
    if ($cache !== false) return $cache;
    $id = $_SESSION['uid'] ?? null;
    if (!$id) return $cache = null;
    $u = row('SELECT id, first_name, last_name, username, photo, login_enabled, must_change_password, status FROM members WHERE id = ?', [$id]);
    if (!$u || !$u['login_enabled']) {
        $_SESSION = [];
        return $cache = null;
    }
    $u['roles'] = rows('SELECT r.id, r.name, r.permissions, r.is_system FROM roles r JOIN member_roles mr ON mr.role_id = r.id WHERE mr.member_id = ?', [$id]);
    $perms = [];
    foreach ($u['roles'] as $r) {
        foreach ((array)json_decode($r['permissions'], true) as $p) $perms[$p] = true;
        if ($r['is_system']) $perms = array_fill_keys(array_keys(PERMISSIONS), true);
    }
    $u['is_admin'] = (bool)array_filter($u['roles'], fn($r) => $r['is_system']);
    $u['perms'] = $perms;
    return $cache = $u;
}

function can(string $perm): bool
{
    $u = current_user();
    return $u !== null && isset($u['perms'][$perm]);
}

function can_any(string ...$perms): bool
{
    foreach ($perms as $p) if (can($p)) return true;
    return false;
}

function require_login(): array
{
    $u = current_user();
    if (!$u) {
        $_SESSION['after_login'] = $_SERVER['REQUEST_URI'] ?? '';
        redirect('login');
    }
    return $u;
}

function require_perm(string $perm): void
{
    if (!can($perm)) abort(403, 'Bu işlem için yetkiniz yok.');
}

/** Bir üyenin kaydını görüntüleyebilir mi? (kendi kaydı her zaman) */
function can_view_member(int $memberId): bool
{
    $u = current_user();
    return $u && ((int)$u['id'] === $memberId || can('members.view'));
}

function can_view_sensitive(int $memberId): bool
{
    $u = current_user();
    return $u && ((int)$u['id'] === $memberId || can('members.sensitive'));
}

function can_view_docs(int $memberId): bool
{
    $u = current_user();
    return $u && ((int)$u['id'] === $memberId || can('documents.view') || can('documents.manage'));
}

function login_throttled(string $username): bool
{
    $since = date('Y-m-d H:i:s', time() - 15 * 60);
    $byUser = (int)val('SELECT COUNT(*) FROM login_attempts WHERE username = ? AND success = 0 AND created_at > ?', [$username, $since]);
    $byIp = (int)val('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND success = 0 AND created_at > ?', [client_ip(), $since]);
    return $byUser >= 5 || $byIp >= 20;
}

function attempt_login(string $username, string $password): array
{
    $username = mb_strtolower(trim($username));
    if ($username === '' || $password === '') return [false, 'Kullanıcı adı ve şifre gerekli.'];
    if (login_throttled($username)) return [false, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.'];

    $u = row('SELECT id, password_hash, login_enabled FROM members WHERE username = ?', [$username]);
    $ok = $u && $u['login_enabled'] && $u['password_hash'] && password_verify($password, $u['password_hash']);
    if (!$u) password_verify($password, '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG'); // zamanlama eşitleme

    insert('login_attempts', ['username' => $username, 'ip' => client_ip(), 'success' => $ok ? 1 : 0, 'created_at' => now()]);
    if (!$ok) return [false, 'Kullanıcı adı veya şifre hatalı.'];

    if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
        q('UPDATE members SET password_hash = ? WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $u['id']]);
    }
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$u['id'];
    q('UPDATE members SET last_login_at = ? WHERE id = ?', [now(), $u['id']]);
    audit('login', 'member', (int)$u['id']);
    return [true, ''];
}

function logout(): void
{
    audit('logout', 'member', current_user()['id'] ?? null);
    $_SESSION = [];
    session_regenerate_id(true);
}

function password_problem(string $p): ?string
{
    if (mb_strlen($p) < 8) return 'Şifre en az 8 karakter olmalı.';
    if (!preg_match('/[A-Za-zÇĞİÖŞÜçğıöşü]/u', $p) || !preg_match('/\d/', $p)) return 'Şifre en az bir harf ve bir rakam içermeli.';
    return null;
}
