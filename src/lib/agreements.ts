import 'server-only';
import { createHash } from 'node:crypto';

/** İmzalanan metnin parmak izi: imzadan sonra metin değişirse anlaşılır. */
export async function bodyHash(a: { title: string; version: string | null; body: string | null }) {
  return createHash('sha256').update(`${a.title}\n${a.version ?? ''}\n${a.body ?? ''}`).digest('hex');
}

/** Yönetimin başlangıç noktası olarak kullanabileceği örnek taslaklar (hukuki inceleme gerektirir). */
export const TEMPLATES: Record<string, string> = {
  feragatname: `SORUMLULUK FERAGATNAMESİ

Ben, aşağıda imzası bulunan gönüllü üye olarak;

1. Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği (GÖNDAK) bünyesinde katıldığım eğitim, tatbikat, arama kurtarma ve destek faaliyetlerinin doğası gereği fiziksel risk içerdiğini bildiğimi,
2. Faaliyetlere kendi isteğimle ve gönüllü olarak katıldığımı,
3. Bana verilen güvenlik talimatlarına, ekip liderinin ve görevlilerin yönlendirmelerine uyacağımı, kişisel koruyucu donanımımı kullanacağımı,
4. Sağlık durumum faaliyetlere katılmama engel oluşturuyorsa bunu derneğe önceden bildireceğimi,
5. Talimatlara aykırı davranışlarımdan doğabilecek zararlardan kendimin sorumlu olduğunu

kabul ve beyan ederim.

Bu beyan, dernek üyeliğim süresince geçerlidir.`,
  sozlesme: `GÖNÜLLÜ ÜYELİK SÖZLEŞMESİ

Bu sözleşme, Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği (GÖNDAK) ile aşağıda imzası bulunan gönüllü üye arasında yapılmıştır.

Gönüllü üye;
1. Dernek tüzüğüne, iç yönergelerine ve yönetim kurulu kararlarına uymayı,
2. Eğitim ve tatbikatlara düzenli olarak katılmayı,
3. Acil çağrılarda müsaitlik durumunu dürüstçe bildirmeyi,
4. Görev sırasında edindiği kişisel ve gizli bilgileri kimseyle paylaşmamayı,
5. Derneğe ait malzeme ve araçları özenle kullanmayı ve zimmetindekileri iade etmeyi,
6. Derneği temsil ederken dernek itibarını zedeleyecek davranışlardan kaçınmayı

kabul eder.

Dernek; gönüllüye eğitim imkânı sağlamayı, görev sırasında gerekli koruyucu donanımı imkânlar ölçüsünde temin etmeyi ve gönüllünün kişisel verilerini mevzuata uygun şekilde korumayı taahhüt eder.

Taraflardan her biri bu sözleşmeyi yazılı bildirimle sona erdirebilir.`,
  kvkk: `KİŞİSEL VERİLERİN KORUNMASI — AYDINLATMA METNİ VE AÇIK RIZA

Veri sorumlusu: Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği (GÖNDAK)

İşlenen veriler: Kimlik (ad, soyad, T.C. kimlik no, doğum tarihi), iletişim (telefon, e-posta, adres), sağlık (kan grubu, kronik hastalık, alerji, kullanılan ilaçlar), acil durumda aranacak kişi bilgileri, eğitim ve sertifika bilgileri, fotoğraf.

İşleme amaçları: Üyelik işlemlerinin yürütülmesi, arama kurtarma ve ilk yardım faaliyetlerinin planlanması, görev sırasında sağlığınızın korunması, acil durumda yakınlarınıza ulaşılması, eğitim ve yeterlilik takibi, yasal yükümlülüklerin yerine getirilmesi.

Aktarım: Verileriniz yalnızca kanunen yetkili kamu kurumlarına (ör. AFAD) ve faaliyet sırasında gerekli olduğu ölçüde sağlık kuruluşlarına aktarılabilir.

Saklama: Verileriniz üyeliğiniz süresince ve sonrasında mevzuatın öngördüğü süre kadar saklanır. Sağlık ve kimlik numarası bilgileri şifreli olarak tutulur.

Haklarınız: 6698 sayılı Kanun'un 11. maddesi uyarınca verilerinize erişme, düzeltilmesini veya silinmesini isteme, işlemeye itiraz etme haklarına sahipsiniz. Başvurularınızı derneğe yazılı olarak iletebilirsiniz.

AÇIK RIZA: Yukarıdaki aydınlatma metnini okudum. Sağlık verilerim dahil kişisel verilerimin belirtilen amaçlarla işlenmesine açık rızam ile onay veriyorum.`,
};
