<?php
declare(strict_types=1);

/**
 * Bağımlılıksız Web Push (VAPID + RFC 8291 aes128gcm) gönderici.
 * Paylaşımlı hostingde composer gerekmeden çalışır (openssl + curl yeterli).
 */

function b64u(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64u_dec(string $s): string
{
    return (string)base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4));
}

/** VAPID anahtar çifti üretir: ['public' => b64url(65 bayt), 'private_pem' => PEM] */
function vapid_generate(): array
{
    $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    openssl_pkey_export($k, $pem);
    $d = openssl_pkey_get_details($k)['ec'];
    $pub = "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT);
    return ['public' => b64u($pub), 'private_pem' => $pem];
}

function vapid_keys(): ?array
{
    $file = storage_dir('keys') . '/vapid.json';
    if (!is_file($file)) {
        $keys = vapid_generate();
        file_put_contents($file, json_encode($keys));
        chmod($file, 0600);
    }
    return json_decode((string)file_get_contents($file), true) ?: null;
}

/** Ham (65 bayt) P-256 açık anahtarını PEM'e çevirir */
function p256_pub_to_pem(string $raw): string
{
    $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $raw;
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
}

/** DER ECDSA imzasını JWS için ham r||s formatına çevirir */
function der_to_raw_sig(string $der): string
{
    $pos = 2;
    if (ord($der[1]) & 0x80) $pos += ord($der[1]) & 0x7f;
    $parts = [];
    for ($i = 0; $i < 2; $i++) {
        $pos++; // 0x02
        $len = ord($der[$pos++]);
        $v = substr($der, $pos, $len);
        $pos += $len;
        $parts[] = str_pad(ltrim($v, "\0"), 32, "\0", STR_PAD_LEFT);
    }
    return $parts[0] . $parts[1];
}

function vapid_jwt(string $endpoint, array $keys, string $subject): string
{
    $u = parse_url($endpoint);
    $aud = $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
    $h = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
    $p = b64u(json_encode(['aud' => $aud, 'exp' => time() + 12 * 3600, 'sub' => $subject]));
    openssl_sign("$h.$p", $sig, $keys['private_pem'], OPENSSL_ALGO_SHA256);
    return "$h.$p." . b64u(der_to_raw_sig($sig));
}

/** RFC 8291 yük şifrelemesi */
function push_encrypt(string $payload, string $uaPublic, string $authSecret): string
{
    $eph = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    $d = openssl_pkey_get_details($eph)['ec'];
    $asPublic = "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT);
    $shared = openssl_pkey_derive(openssl_pkey_get_public(p256_pub_to_pem($uaPublic)), $eph, 32);
    if ($shared === false) throw new RuntimeException('ECDH başarısız');
    $shared = str_pad($shared, 32, "\0", STR_PAD_LEFT);

    $ikm = hash_hkdf('sha256', $shared, 32, "WebPush: info\0" . $uaPublic . $asPublic, $authSecret);
    $salt = random_bytes(16);
    $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
    $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);

    $tag = '';
    $cipher = openssl_encrypt($payload . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    return $salt . pack('N', 4096) . chr(65) . $asPublic . $cipher . $tag;
}

/** Tek bir aboneliğe bildirim gönderir. HTTP durum kodunu döndürür (0 = ağ hatası). */
function push_send(array $sub, array $message): int
{
    $keys = vapid_keys();
    $body = push_encrypt(json_encode($message, JSON_UNESCAPED_UNICODE), b64u_dec($sub['p256dh']), b64u_dec($sub['auth']));
    $subject = 'mailto:' . (cfg('push_contact') ?: 'noreply@dijispark.com');
    $ch = curl_init($sub['endpoint']);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/octet-stream',
            'Content-Encoding: aes128gcm',
            'TTL: 86400',
            'Urgency: high',
            'Authorization: vapid t=' . vapid_jwt($sub['endpoint'], $keys, $subject) . ', k=' . $keys['public'],
        ],
    ]);
    curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return $code;
}

/**
 * Üye listesine bildirim gönderir; geçersiz abonelikleri temizler.
 * @return array{0:int,1:int} [başarılı, başarısız]
 */
function push_to_members(array $memberIds, string $title, string $body, string $link = ''): array
{
    if (!$memberIds) return [0, 0];
    $ok = $fail = 0;
    $in = implode(',', array_map('intval', $memberIds));
    $msg = ['title' => $title, 'body' => $body, 'url' => $link ?: base() . '/', 'tag' => 'gondak-' . time()];
    foreach (rows("SELECT * FROM push_subscriptions WHERE member_id IN ($in)") as $s) {
        try {
            $code = push_send($s, $msg);
        } catch (Throwable $e) {
            error_log('push: ' . $e->getMessage());
            $code = 0;
        }
        if ($code >= 200 && $code < 300) $ok++;
        else {
            $fail++;
            if (in_array($code, [400, 403, 404, 410], true)) q('DELETE FROM push_subscriptions WHERE id = ?', [$s['id']]);
        }
    }
    return [$ok, $fail];
}
