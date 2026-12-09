<?php
declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = cfg('db');
    $opts = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];
    if (($c['driver'] ?? 'mysql') === 'sqlite') {
        $pdo = new PDO('sqlite:' . $c['sqlite_path'], null, null, $opts);
        $pdo->exec('PRAGMA journal_mode=WAL');
    } else {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], (int)($c['port'] ?? 3306), $c['name']);
        $pdo = new PDO($dsn, $c['user'], $c['pass'], $opts);
        $pdo->exec("SET time_zone = '+03:00'");
    }
    return $pdo;
}

function db_driver(): string
{
    return cfg('db.driver', 'mysql') === 'sqlite' ? 'sqlite' : 'mysql';
}

function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function row(string $sql, array $params = []): ?array
{
    $r = q($sql, $params)->fetch();
    return $r ?: null;
}

function rows(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}

function val(string $sql, array $params = [])
{
    $v = q($sql, $params)->fetchColumn();
    return $v === false ? null : $v;
}

function insert(string $table, array $data): int
{
    $cols = array_keys($data);
    $sql = 'INSERT INTO ' . $table . ' (' . implode(',', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')';
    q($sql, array_values($data));
    return (int)db()->lastInsertId();
}

function update(string $table, array $data, int $id): void
{
    $set = implode(',', array_map(fn($c) => "$c = ?", array_keys($data)));
    q("UPDATE $table SET $set WHERE id = ?", [...array_values($data), $id]);
}

function audit(string $action, string $entity = '', ?int $entityId = null, string $details = ''): void
{
    try {
        insert('audit_log', [
            'actor_id'   => current_user()['id'] ?? null,
            'action'     => $action,
            'entity'     => $entity,
            'entity_id'  => $entityId,
            'details'    => mb_substr($details, 0, 1000),
            'ip'         => client_ip(),
            'created_at' => now(),
        ]);
    } catch (Throwable $e) {
        error_log('audit failed: ' . $e->getMessage());
    }
}

function schema_sql(string $driver): array
{
    $pk = $driver === 'sqlite' ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $fk = $driver === 'sqlite' ? 'INTEGER' : 'INT UNSIGNED';
    $tail = $driver === 'sqlite' ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci';

    $t = [];
    $t[] = "CREATE TABLE IF NOT EXISTS members (
        id $pk,
        member_no VARCHAR(20) NULL,
        first_name VARCHAR(80) NOT NULL,
        last_name VARCHAR(80) NOT NULL,
        tc_enc TEXT NULL,
        tc_hash VARCHAR(64) NULL,
        birth_date DATE NULL,
        gender VARCHAR(10) NULL,
        phone VARCHAR(30) NULL,
        email VARCHAR(150) NULL,
        address TEXT NULL,
        profession VARCHAR(120) NULL,
        emergency_name VARCHAR(120) NULL,
        emergency_phone VARCHAR(30) NULL,
        emergency_relation VARCHAR(60) NULL,
        blood_type VARCHAR(10) NULL,
        medications_enc TEXT NULL,
        allergies_enc TEXT NULL,
        health_notes_enc TEXT NULL,
        join_date DATE NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'aktif',
        is_operational TINYINT NOT NULL DEFAULT 0,
        team VARCHAR(80) NULL,
        afad_accredited TINYINT NOT NULL DEFAULT 0,
        afad_no VARCHAR(60) NULL,
        afad_date DATE NULL,
        afad_expiry DATE NULL,
        first_aid TINYINT NOT NULL DEFAULT 0,
        first_aid_no VARCHAR(60) NULL,
        first_aid_expiry DATE NULL,
        radio TINYINT NOT NULL DEFAULT 0,
        radio_class VARCHAR(40) NULL,
        radio_callsign VARCHAR(30) NULL,
        radio_no VARCHAR(60) NULL,
        radio_expiry DATE NULL,
        driving_license VARCHAR(40) NULL,
        photo VARCHAR(120) NULL,
        notes TEXT NULL,
        system_account TINYINT NOT NULL DEFAULT 0,
        username VARCHAR(60) NULL,
        password_hash VARCHAR(255) NULL,
        login_enabled TINYINT NOT NULL DEFAULT 0,
        must_change_password TINYINT NOT NULL DEFAULT 1,
        last_login_at DATETIME NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE UNIQUE INDEX ux_members_username ON members(username)";
    $t[] = "CREATE UNIQUE INDEX ux_members_tc ON members(tc_hash)";
    $t[] = "CREATE INDEX ix_members_status ON members(status)";

    $t[] = "CREATE TABLE IF NOT EXISTS roles (
        id $pk,
        name VARCHAR(80) NOT NULL,
        description VARCHAR(255) NULL,
        permissions TEXT NOT NULL,
        is_system TINYINT NOT NULL DEFAULT 0
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS member_roles (
        member_id $fk NOT NULL,
        role_id $fk NOT NULL,
        PRIMARY KEY (member_id, role_id)
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS trainings (
        id $pk,
        name VARCHAR(150) NOT NULL,
        category VARCHAR(80) NULL,
        description TEXT NULL,
        validity_months INT NULL,
        is_active TINYINT NOT NULL DEFAULT 1
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS member_trainings (
        id $pk,
        member_id $fk NOT NULL,
        training_id $fk NOT NULL,
        completed_date DATE NULL,
        expiry_date DATE NULL,
        provider VARCHAR(150) NULL,
        hours INT NULL,
        certificate_no VARCHAR(80) NULL,
        document_id $fk NULL,
        notes TEXT NULL,
        created_by $fk NULL,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_mt_member ON member_trainings(member_id)";

    $t[] = "CREATE TABLE IF NOT EXISTS documents (
        id $pk,
        member_id $fk NOT NULL,
        category VARCHAR(30) NOT NULL,
        title VARCHAR(200) NOT NULL,
        stored_name VARCHAR(120) NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        mime VARCHAR(100) NOT NULL,
        size INT NOT NULL,
        expiry_date DATE NULL,
        uploaded_by $fk NULL,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_docs_member ON documents(member_id)";

    $t[] = "CREATE TABLE IF NOT EXISTS agreements (
        id $pk,
        title VARCHAR(200) NOT NULL,
        kind VARCHAR(20) NOT NULL,
        version VARCHAR(20) NULL,
        description TEXT NULL,
        is_required TINYINT NOT NULL DEFAULT 1,
        is_active TINYINT NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS member_agreements (
        id $pk,
        member_id $fk NOT NULL,
        agreement_id $fk NOT NULL,
        signed_date DATE NOT NULL,
        document_id $fk NULL,
        notes VARCHAR(255) NULL,
        recorded_by $fk NULL,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_ma_member ON member_agreements(member_id)";

    $t[] = "CREATE TABLE IF NOT EXISTS meetings (
        id $pk,
        title VARCHAR(200) NOT NULL,
        meeting_date DATE NOT NULL,
        location VARCHAR(150) NULL,
        notes TEXT NULL,
        created_by $fk NULL,
        created_at DATETIME NOT NULL
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS attendance (
        meeting_id $fk NOT NULL,
        member_id $fk NOT NULL,
        present TINYINT NOT NULL DEFAULT 0,
        excused TINYINT NOT NULL DEFAULT 0,
        PRIMARY KEY (meeting_id, member_id)
    )$tail";
    $t[] = "CREATE INDEX ix_att_member ON attendance(member_id)";

    $t[] = "CREATE TABLE IF NOT EXISTS events (
        id $pk,
        title VARCHAR(200) NOT NULL,
        category VARCHAR(20) NOT NULL DEFAULT 'diger',
        start_at DATETIME NOT NULL,
        end_at DATETIME NULL,
        all_day TINYINT NOT NULL DEFAULT 0,
        location VARCHAR(200) NULL,
        description TEXT NULL,
        created_by $fk NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_events_start ON events(start_at)";

    $t[] = "CREATE TABLE IF NOT EXISTS push_subscriptions (
        id $pk,
        member_id $fk NOT NULL,
        endpoint VARCHAR(500) NOT NULL,
        p256dh VARCHAR(200) NOT NULL,
        auth VARCHAR(100) NOT NULL,
        user_agent VARCHAR(255) NULL,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_push_member ON push_subscriptions(member_id)";

    $t[] = "CREATE TABLE IF NOT EXISTS notifications (
        id $pk,
        title VARCHAR(120) NOT NULL,
        body VARCHAR(500) NOT NULL,
        link VARCHAR(300) NULL,
        target VARCHAR(100) NOT NULL,
        recipients INT NOT NULL DEFAULT 0,
        sent_ok INT NOT NULL DEFAULT 0,
        sent_fail INT NOT NULL DEFAULT 0,
        created_by $fk NULL,
        created_at DATETIME NOT NULL
    )$tail";

    $t[] = "CREATE TABLE IF NOT EXISTS audit_log (
        id $pk,
        actor_id $fk NULL,
        action VARCHAR(60) NOT NULL,
        entity VARCHAR(40) NULL,
        entity_id $fk NULL,
        details TEXT NULL,
        ip VARCHAR(45) NULL,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_audit_created ON audit_log(created_at)";

    $t[] = "CREATE TABLE IF NOT EXISTS login_attempts (
        id $pk,
        username VARCHAR(60) NOT NULL,
        ip VARCHAR(45) NOT NULL,
        success TINYINT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL
    )$tail";
    $t[] = "CREATE INDEX ix_login_attempts ON login_attempts(username, created_at)";

    if ($driver === 'sqlite') {
        $t = array_map(fn($s) => preg_replace('/^CREATE (UNIQUE )?INDEX /', 'CREATE $1INDEX IF NOT EXISTS ', $s), $t);
    }
    return $t;
}
