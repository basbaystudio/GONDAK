# GÖNDAK Üye Paneli

**Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği** için üye yönetim paneli.
Yayın adresi: `https://dijispark.com/gondak` · Dijispark gönüllü projesidir.

- PHP 8.1+ ve MySQL/MariaDB (paylaşımlı hostingde çalışır, composer / build adımı yok)
- PWA: telefona "Ana ekrana ekle" ile uygulama gibi kurulur, anlık bildirim alır
- TC Kimlik No ve sağlık bilgileri (ilaç, alerji, sağlık notu) veritabanında **şifreli** saklanır (libsodium)

## Özellikler

| Modül | Açıklama |
|---|---|
| Ana sayfa | Herkes toplam / aktif / pasif / operasyonel üye, AFAD, ilk yardım, telsiz sayılarını görür. Yetkililer süresi dolan belgeleri ve imzalanmamış zorunlu sözleşmeleri görür. |
| Üyeler | Fotoğraf, TC, iletişim, kan grubu, ilaç/alerji, acil durumda aranacak kişi, katılım tarihi, aktif/pasif, operasyonel, AFAD akreditasyonu, ilk yardım ve telsiz lisansı (bitiş tarihleriyle) |
| Eğitimler | Eğitim kataloğu + her üyenin aldığı eğitimler (tarih, geçerlilik, kurum, sertifika dosyası) |
| Belgeler | Üye başına belge yükleme (PDF/JPG/PNG/DOC), indirme yetki kontrollü |
| Sözleşmeler & feragatnameler | Zorunlu belgeler tanımlanır, üye bazında imza tarihi + imzalı kopya |
| Toplantı yoklaması | Tik usulü yoklama, mazeretli seçeneği, üye bazında geldi/gelmedi sayısı ve katılım oranı. **Yalnızca Sosyal Medya (ve admin)** görür. |
| Etkinlik takvimi | Aylık takvim, yaklaşan etkinlikler, "telefon takvimine ekle" (.ics). Herkes görür; Sosyal Medya ve Eğitim Birimi ekler. |
| Anlık bildirim | Sosyal Medya; tüm aktif üyelere, operasyonel üyelere ya da bir role telefon bildirimi gönderir. PWA olarak kuran kullanıcılardan bildirim izni istenir. |
| Roller & yetkiler | Roller panelden düzenlenir, yeni rol eklenir |
| İşlem kayıtları | Kim hangi üyenin hassas bilgisine / belgesine baktı, ne değiştirdi (KVKK) |
| CSV dışa aktarma | Excel uyumlu |
| Aç / kapa | Sistem sayfasından veya Dijispark admin panelinden uygulama kapatılabilir |

## Varsayılan roller

| Rol | Yetkiler |
|---|---|
| **Sistem Yöneticisi** (`admin`) | Her şey. Korumalı: silinemez, kısıtlanamaz, yalnızca başka bir yönetici atayabilir. Üye sayılarına dahil edilmez. |
| **Sosyal Medya** | Panel yönetimi: tüm yetkiler (roller, yoklama, bildirim, takvim, üyeler…) |
| **Dernek Başkanı** | Tüm üye bilgilerini, hassas bilgileri, belgeleri ve işlem kayıtlarını görüntüler; CSV |
| **Eğitim Birimi** | Üye bilgilerini, eğitimleri, belgeleri, sözleşmeleri günceller; **üyelere giriş bilgisi tanımlar**; takvime etkinlik ekler |
| **Lojistik** | Üye listesi + sağlık / acil durum bilgileri (operasyon hazırlığı) |
| *(rol yok)* | Normal üye: ana sayfa istatistikleri, takvim, kendi profili, belgeleri ve şifre değişikliği |

Tümü **Roller & Yetkiler** sayfasından değiştirilebilir.

## Kurulum (dijispark.com/gondak)

1. Hosting panelinden (cPanel vb.) bir MySQL veritabanı ve kullanıcısı oluşturun.
2. Bu deponun içeriğini sunucuda `public_html/gondak/` klasörüne yükleyin
   (`.git` klasörünü yüklemenize gerek yok). `storage/` klasörü yazılabilir olmalı.
3. Tarayıcıda `https://dijispark.com/gondak/install.php` adresini açın:
   veritabanı bilgilerini ve **admin** şifresini girin, **Kur**'a basın.
   Kurulum `config.php`'yi oluşturur, tabloları kurar, rolleri ve admin hesabını açar, sonra kendini kilitler.
4. **`config.php` dosyasını güvenli bir yere yedekleyin.** İçindeki `app_key` kaybolursa
   şifreli TC ve sağlık bilgileri geri getirilemez.
5. `admin` ile giriş yapın → üyeleri ekleyin → Eğitim Birimi sorumlusuna hesap açıp rolünü verin.

### Güvenlik notları
- Belgeler ve fotoğraflar `storage/` altındadır; Apache `.htaccess` ile doğrudan erişimi engeller.
  Sunucu Nginx ise ya da daha güvenli olsun isterseniz `config.php` → `storage_path`'i web kökü
  dışına alın (örn. `/home/KULLANICI/gondak_storage`) ve mevcut `storage/` içeriğini oraya taşıyın.
- HTTPS zorunlu (`.htaccess` yönlendirir). Anlık bildirimler ve PWA yalnızca HTTPS'te çalışır.
- 15 dakikada 5 hatalı girişte hesap geçici olarak kilitlenir. İlk girişte şifre değişimi zorunludur.
- Tüm formlarda CSRF koruması, sıkı Content-Security-Policy, yetki kontrollü dosya indirme.
- Sayfalar ve kişisel veriler telefonda önbelleğe alınmaz (service worker yalnızca CSS/JS/ikon saklar).

### Panel başka bir klasörde yayınlanacaksa
`config.php` → `base_url` ve `manifest.webmanifest` içindeki `/gondak/` yollarını değiştirin.

## Dijispark admin panelinden aç / kapa

Uygulama kapalıyken admin dışındaki herkes "Panel geçici olarak kapalı" ekranını görür.

- **GÖNDAK içinden:** admin → *Sistem* → "Uygulamayı kapat / aç".
- **Dijispark admin panelinden:** `dijispark-panel/gondak-toggle.php` dosyasını kendi yönetim
  panelinize kopyalayın, içindeki `GONDAK_CONTROL_TOKEN`'a `config.php`'deki `control_token`
  değerini yazın ve admin sayfanızda `require` edin. Hazır, onaylı bir buton gösterir.
  (Bu klasör GÖNDAK sunucusunda erişime kapalıdır; yalnızca örnek kod olarak durur.)

Uç nokta (sunucudan sunucuya, anahtarı tarayıcıya koymayın):

```
POST https://dijispark.com/gondak/control.php
Authorization: Bearer <control_token>
Content-Type: application/json

{"action": "status" | "enable" | "disable", "message": "Kapalı ekranında gösterilecek mesaj (isteğe bağlı)"}
```

## Anlık bildirimler
- VAPID anahtarları ilk kurulumda `storage/keys/vapid.json` içinde otomatik üretilir (harici servis / hesap gerekmez).
- Android (Chrome) ve masaüstünde çalışır. **iPhone'da** iOS 16.4+ gerekir ve uygulamanın Safari'den
  "Ana Ekrana Ekle" ile kurulmuş olması şarttır; izin, ana ekrandan açılan uygulamada sarı şeritteki
  "Bildirimleri aç" düğmesiyle istenir.
- *Bildirim Gönder* sayfası bildirimleri açmamış aktif üyeleri listeler.

## Yerel geliştirme
```bash
mkdir -p /tmp/www && ln -s "$PWD" /tmp/www/gondak
php -S 127.0.0.1:8080 -t /tmp/www
# http://127.0.0.1:8080/gondak/install.php → Veritabanı türü: SQLite
```

## Klasör yapısı
```
index.php            Ön denetleyici (?r=sayfa)
install.php          Kurulum sihirbazı
control.php          Dijispark paneli aç/kapa uç noktası
sw.js, manifest.webmanifest, offline.html   PWA
app/                 Uygulama kodu (web erişimine kapalı)
  pages/             Sayfalar
assets/              CSS, JS, ikonlar
storage/             Veritabanı (SQLite), belgeler, fotoğraflar, anahtarlar (web erişimine kapalı)
dijispark-panel/     Dijispark admin paneline eklenecek buton kodu
```

## Ekran görüntüleri
`docs/ekranlar/` klasöründe.
