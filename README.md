# GÖNDAK Üye Paneli

**Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği** (1999) için üye yönetim paneli.
Telefona uygulama gibi kurulabilir (PWA) ve anlık bildirim gönderebilir.

> Dijispark gönüllü projesidir. Ticari değildir; tamamen **ücretsiz** planlarla çalışır
> (Vercel Hobby + Supabase Free).

![Ana sayfa](docs/ekranlar/ana-sayfa.png)

## Özellikler

| Modül | Açıklama |
|---|---|
| **Üyeler** | Kimlik, iletişim, kan grubu, ilaç/alerji, katılım tarihi, aktif/pasif, operasyonel, AFAD akreditasyonu, ilk yardım ve telsiz lisansı, fotoğraf, belgeler, sözleşme ve feragatname imzaları |
| **Birimler** | Her üye bir birime bağlanır (Arama Kurtarma, Sağlık / İlk Yardım, Lojistik, Haberleşme, Eğitim, Sosyal Medya…), birim sorumlusu, birim başına aktif / operasyonel / müsait sayısı. Birimler serbestçe eklenip düzenlenir |
| **Üye Rehberi** | Tüm üyeler birbirinin telefonunu ve e-postasını görür (arama, WhatsApp bağlantısı), birime göre süzülebilir |
| **Acil Çağrı** | Yalnızca yönetim (başkan, başkan yardımcısı, yönetim kurulu) başlatır; birim ayrımı yapılmadan tüm aktif üyelere acil bildirim gider. Üyeler “Geliyorum / X dk sonra / Gelemiyorum” der, canlı pano 15 saniyede bir yenilenir. Kapatınca görev kaydına dönüşür |
| **Müsaitlik** | Her üye anlık durumunu (müsait, meşgul, şehir dışı, hasta, izinli) ve haftalık müsait gün/saatlerini profilinden seçer; acil çağrıda “planına göre şu an müsait” görünür |
| **Destek Alanları** | Üyeler derneğe hangi konularda destek olabileceklerini işaretler (haberleşme, yemek dağıtımı, deprem/doğa arama kurtarma, sosyal medya, yazılım, fotoğraf, eğitim…). Yönetim, alan bazında kimlerin destek olabileceğini görür |
| **Görev Kayıtları** | Operasyon, arama, tatbikat ve nöbetler; kim katıldı, kaç saat (yıllık gönüllü saati) |
| **Eğitimler ve Rozetler** | Sosyal Medya ve Eğitim Birimi yeni eğitim ve rozet ekler (rozet önizlemeli, kenarlar otomatik kırpılır), eğitimi üyelere toplu işler. Eğitim kataloğu, geçerlilik süresi, temel eğitimler, **rozetler** (adıyla birlikte gösterilir), AFAD Kentsel Arama Kurtarma akreditasyon mührü (eğitimlerden ayrı), ilk yardım ve telsiz lisansı etiketleri, yeterlilik matrisi (üye × eğitim) |
| **Etkinlik Takvimi** | Aylık takvim, katılım bildirimi (RSVP), kontenjan, telefona ekleme (.ics). Eğitime bağlı etkinlikte katılanlara eğitim kaydı otomatik işlenir |
| **Toplantı Yoklaması** | Haftalık toplantılarda tik usulü yoklama, kişi başı katılım istatistiği (yalnızca Sosyal Medya ekibi) |
| **Duyurular** | Sabitlenebilir duyurular, “Okudum” onayı ve kim okudu / okumadı listesi |
| **Malzeme & Envanter** | Zimmet, iade, bakım ve son kullanma takibi, hareket geçmişi |
| **Araçlar** | Muayene, trafik sigortası, kasko, bakım tarihi/km, kullanım ve gider kaydı |
| **Aidat** | Yıllık aidat tutarı, ödeme kaydı, ödeyen / ödemeyen listesi |
| **Anlık Bildirim** | Uygulamayı ana ekrana ekleyenlere bildirim (tüm / operasyonel / birim / rol bazlı) |
| **Otomatik hatırlatmalar** | Belge, eğitim, lisans, malzeme ve araç süreleri dolmadan 30 gün, 7 gün kala ve son gün bildirim; yarınki etkinlik hatırlatması |
| **Excel'den aktarım** | Şablonu indir, doldur, önizle, aktar (TC doğrulama, tekrar kontrolü) |
| **Yedekleme** | Her ayın 1'inde otomatik yedek (son 12 saklanır), istenince elle yedek |
| **Sistem** | Uygulamayı tek tuşla kapat/aç, işlem kayıtları (audit log) |

## Roller

| Rol | Yetki |
|---|---|
| **Sistem Yöneticisi** (`admin`) | Her şey + Sistem sayfası. Kısıtlanamaz |
| **Sosyal Medya** | Acil çağrı hariç tüm panel yönetimi (yoklama, bildirim, duyuru, roller…) |
| **Dernek Başkanı** / **Başkan Yardımcısı** | Tüm bilgileri görür; **acil çağrı başlatır**, duyuru, görev, aidat, etkinlik |
| **Yönetim Kurulu** | Üyeleri görür, **acil çağrı başlatır**, duyuru ve etkinlik |
| **Eğitim Birimi** | Üye bilgileri, eğitimler, belgeler, Excel aktarımı; üyelere giriş bilgisi tanımlar |
| **Lojistik** | Malzeme, araç, görev kayıtları |
| *(rolsüz üye)* | Kendi profili, rehber, takvim, duyurular, acil çağrı yanıtı |

Roller ve yetkiler **Roller** sayfasından değiştirilebilir, yeni rol eklenebilir.
Rol paneldeki **yetkiyi**, birim ise üyenin dernekteki **görev yerini** belirler; ikisi birbirinden bağımsızdır.

## Güvenlik

- TC kimlik no, ilaç, alerji ve sağlık notları veritabanında **AES-256-GCM ile şifreli** tutulur (`APP_KEY`).
- Şifreler bcrypt ile saklanır; giriş denemeleri sınırlıdır (kullanıcı başı 5, IP başı 30 / 15 dk).
- Dosyalar özel (private) depoda durur ve yalnızca yetkili kullanıcıya panel üzerinden verilir. Dosya türü içerikten doğrulanır.
- Supabase tablolarında RLS açık ve politika yok: Supabase'in herkese açık API'si üzerinden veriye erişilemez.
- Tüm önemli işlemler İşlem Kayıtları'na yazılır.

## Kurulum (ücretsiz)

### 1. Supabase

1. [supabase.com](https://supabase.com) → **New project** (bölge: Frankfurt / `eu-central-1`). Veritabanı şifresini not edin.
2. **Project Settings → Database → Connection string → Transaction pooler** (port `6543`) adresini kopyalayın → `DATABASE_URL`.
3. **Project Settings → API**: `Project URL` → `SUPABASE_URL`, `service_role` anahtarı → `SUPABASE_SERVICE_ROLE_KEY`.
   (Bu anahtar gizlidir, yalnızca Vercel ortam değişkenine girilir.)

Depolama kovası (`gondak`) kurulumda otomatik oluşturulur.

### 2. Vercel

1. Vercel'de **Add New → Project** → bu GitHub deposunu seçin (Framework: Next.js).
2. **Environment Variables** bölümüne şunları girin:

| Değişken | Değer |
|---|---|
| `DATABASE_URL` | Supabase pooler adresi (`...pooler.supabase.com:6543/postgres`) |
| `SUPABASE_URL` | `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role anahtarı |
| `APP_KEY` | `openssl rand -base64 32` çıktısı. **Kaybetmeyin**: şifreli veriler bu anahtar olmadan okunamaz |
| `CRON_SECRET` | Rastgele uzun bir metin (`openssl rand -hex 24`) |
| `CONTROL_TOKEN` | *(isteğe bağlı)* Uygulamayı dışarıdan kapat/aç için en az 32 karakter |
| `VAPID_SUBJECT` | *(isteğe bağlı)* `mailto:` ile bir iletişim adresi |

3. **Deploy**.
4. `https://<adres>/kurulum` sayfasını açın, yönetici (`admin`) şifresini belirleyin. Tablolar, roller,
   örnek eğitimler ve sözleşmeler oluşturulur. Kurulum tamamlanınca bu sayfa kapanır.

### 3. Alan adı

Panel **`gondak.dijispark.com`** adresinde, kök dizinde çalışır (`/`, `/uyeler`, `/acil`, `/takvim`…).
Vercel projesinde **Settings → Domains → `gondak.dijispark.com`** ekleyin ve DNS'e Vercel'in gösterdiği
CNAME kaydını girin. `NEXT_PUBLIC_BASE_PATH` boş bırakılır. Ana site (dijispark.com) ayrı projede kalır ve
bu kurulumdan etkilenmez.

### Günlük görev ve yedekler

`vercel.json` içindeki cron her gün **09:00 (TR)** `/api/cron/daily` adresini çağırır
(Hobby planında günde 1 cron ücretsizdir). Bu görev:

- süresi yaklaşan belge/eğitim/lisans/malzeme/araç için hatırlatma gönderir,
- eski oturumları temizler, süresi geçen müsaitlik durumlarını sıfırlar,
- **her ayın 1'inde** veritabanı yedeğini Supabase Storage'a (`backups/`) alır, son 12 yedeği tutar,
- Supabase ücretsiz projesinin hareketsizlikten uykuya geçmesini engeller.

Yedekler **Sistem** sayfasından indirilebilir (`.json.gz`). Şifreli alanlar yedekte de şifrelidir.

## Geliştirme

```bash
npm install
cp .env.example .env.local   # DATABASE_URL yerel Postgres, STORAGE_DRIVER=local
npm run dev                  # http://localhost:3000/kurulum
npm run typecheck
```

`STORAGE_DRIVER=local` iken dosyalar `.local-storage/` klasörüne yazılır.

## Dizin yapısı

```
src/app/(panel)/   Panel sayfaları (üyeler, acil, takvim, envanter, araçlar, aidat…)
src/app/api/       Dosya, fotoğraf, rozet, bildirim, dışa aktarma, cron, yedek, kontrol uçları
src/app/kurulum/   İlk kurulum
src/lib/           Veritabanı, yetki, şifreleme, depolama, bildirim, yedek, hatırlatma
src/components/    Ortak arayüz bileşenleri
public/            Simgeler, service worker, çevrimdışı sayfa
```

## Ekran görüntüleri

| | |
|---|---|
| ![Acil çağrı](docs/ekranlar/acil-cagri.png) | ![Üye rehberi](docs/ekranlar/uye-rehberi.png) |
| ![Takvim](docs/ekranlar/takvim.png) | ![Yeterlilik matrisi](docs/ekranlar/yeterlilik-matrisi.png) |
| ![Üye kartı](docs/ekranlar/uye-karti.png) | ![Excel aktarım](docs/ekranlar/excel-aktar.png) |
