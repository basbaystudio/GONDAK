<?php
declare(strict_types=1);

/**
 * Hassas alanlar (TC Kimlik No, ilaç, alerji, sağlık notu) libsodium ile şifrelenir.
 * KVKK kapsamında özel nitelikli kişisel veriler için ek koruma sağlar.
 */
function app_key(): string
{
    static $key = null;
    if ($key === null) {
        $raw = base64_decode((string)cfg('app_key', ''), true);
        if ($raw === false || strlen($raw) !== SODIUM_CRYPTO_SECRETBOX_KEYBYTES) {
            throw new RuntimeException('config.php içindeki app_key geçersiz.');
        }
        $key = $raw;
    }
    return $key;
}

function enc(?string $plain): ?string
{
    if ($plain === null || $plain === '') return null;
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    return 'v1:' . base64_encode($nonce . sodium_crypto_secretbox($plain, $nonce, app_key()));
}

function dec(?string $cipher): ?string
{
    if ($cipher === null || $cipher === '') return null;
    if (strncmp($cipher, 'v1:', 3) !== 0) return $cipher;
    $raw = base64_decode(substr($cipher, 3), true);
    if ($raw === false || strlen($raw) < SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) return null;
    $nonce = substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $out = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), $nonce, app_key());
    return $out === false ? null : $out;
}

/** Arama / tekillik kontrolü için deterministik özet */
function blind_index(string $value): string
{
    return hash_hmac('sha256', $value, app_key() . '|tc');
}
