<?php
/**
 * GÖNDAK Üye Paneli - Yapılandırma
 * Bu dosyayı "config.php" adıyla kopyalayıp düzenleyin.
 * config.php ASLA git deposuna eklenmemelidir (.gitignore içinde).
 */
return [
    // Panelin yayınlandığı alt klasör (https://dijispark.com/gondak)
    'base_url' => '/gondak',

    // Veritabanı: 'mysql' (önerilen, canlı ortam) veya 'sqlite' (yerel deneme)
    'db' => [
        'driver'   => 'mysql',
        'host'     => 'localhost',
        'port'     => 3306,
        'name'     => 'dijispark_gondak',
        'user'     => 'dijispark_gondak',
        'pass'     => 'BURAYA_GUCLU_SIFRE',
        // sqlite kullanılırsa dosya yolu:
        'sqlite_path' => __DIR__ . '/storage/gondak.sqlite',
    ],

    // Şifreleme anahtarı (TC Kimlik No ve sağlık bilgileri veritabanında şifreli tutulur).
    // install.php ilk çalıştırmada sizin için üretir. KAYBEDERSENİZ ŞİFRELİ VERİLER OKUNAMAZ!
    // Üretmek için: php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"
    'app_key' => '',

    // Yüklenen belgelerin/fotoğrafların saklanacağı klasör.
    // Mümkünse web kökünün DIŞINDA bir klasör verin (örn. /home/KULLANICI/gondak_storage).
    'storage_path' => __DIR__ . '/storage',

    // Yükleme sınırı (bayt)
    'max_upload' => 10 * 1024 * 1024,

    // Süresi dolmak üzere uyarısı kaç gün önceden verilsin
    'expiry_warning_days' => 60,

    // Anlık bildirimlerde (Web Push) iletişim adresi
    'push_contact' => 'info@dijispark.com',

    // Dijispark admin panelinden uygulamayı açıp kapatmak için gizli anahtar
    // (install.php üretir). control.php bu anahtarı ister.
    'control_token' => '',

    // Hata ayrıntılarını göster (yalnızca geliştirmede true)
    'debug' => false,
];
