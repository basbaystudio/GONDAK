import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { dec } from '@/lib/crypto';
import { BLOOD_TYPES } from '@/lib/util';
import { Card, PageHead } from '@/components/ui';
import { Submit } from '@/components/client';
import { updateMyInfoAction } from '../actions';

export const metadata = { title: 'Bilgilerimi Güncelle' };

/** Üye kendi iletişim, sağlık ve acil durum bilgilerini günceller. Başka hiçbir alan değiştirilemez. */
export default async function EditMyInfo({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const u = await requireUser();
  const [m] = await sql`select first_name, last_name, phone, email, address, profession, driving_license, blood_type,
    medications_enc, allergies_enc, health_notes_enc, emergency_name, emergency_relation, emergency_phone from members where id = ${u.id}`;
  const err = (await searchParams).err;
  const v = (k: string) => (m?.[k] ?? '') as string;
  return (
    <>
      <PageHead title="Bilgilerimi güncelle" sub="Telefon, adres, sağlık ve acil durum bilgilerinizi buradan değiştirebilirsiniz.">
        <Link className="btn btn-ghost" href="/profil">Vazgeç</Link>
      </PageHead>
      {err && <div className="alert alert-error">{err}</div>}
      <form action={updateMyInfoAction} className="form">
        <Card title="📞 İletişim bilgilerim">
          <div className="form-grid">
            <label>Telefon<input type="tel" name="phone" maxLength={30} defaultValue={v('phone')} placeholder="05xx xxx xx xx" /></label>
            <label>E-posta<input type="email" name="email" maxLength={150} defaultValue={v('email')} /></label>
            <label className="span-2">Adres<textarea name="address" rows={2} maxLength={500} defaultValue={v('address')} /></label>
            <label>Meslek<input name="profession" maxLength={120} defaultValue={v('profession')} /></label>
            <label>Ehliyet sınıfı<input name="driving_license" maxLength={40} defaultValue={v('driving_license')} placeholder="Örn. B" /></label>
          </div>
        </Card>
        <Card title="❤️ Sağlık bilgilerim" className="card-alert">
          <p className="muted small">Bir kaza ya da acil durumda size doğru müdahale edilebilmesi için önemlidir. Şifreli saklanır; yalnızca siz ve yetkili yöneticiler görür.</p>
          <div className="form-grid">
            <label>Kan grubu<select name="blood_type" defaultValue={v('blood_type')}><option value="">— Bilmiyorum —</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select></label>
            <span />
            <label>Kullandığım ilaçlar<textarea name="medications" rows={2} maxLength={1000} defaultValue={dec(m?.medications_enc) ?? ''} placeholder="Yoksa boş bırakın" /></label>
            <label>Alerjilerim<textarea name="allergies" rows={2} maxLength={1000} defaultValue={dec(m?.allergies_enc) ?? ''} placeholder="Örn. penisilin, arı sokması" /></label>
            <label className="span-2">Hastalıklarım (kronik) / sağlık notu<textarea name="health_notes" rows={2} maxLength={1000} defaultValue={dec(m?.health_notes_enc) ?? ''} placeholder="Örn. astım, şeker hastalığı" /></label>
          </div>
        </Card>
        <Card title="🆘 Acil durumda aranacak kişi">
          <div className="form-grid">
            <label>Adı soyadı<input name="emergency_name" maxLength={120} defaultValue={v('emergency_name')} /></label>
            <label>Yakınlığı<input name="emergency_relation" maxLength={60} defaultValue={v('emergency_relation')} placeholder="Örn. eşim, annem" /></label>
            <label>Telefonu<input type="tel" name="emergency_phone" maxLength={30} defaultValue={v('emergency_phone')} /></label>
          </div>
        </Card>
        <p className="muted small">Adınız, T.C. kimlik numaranız, birim, lisans ve eğitim bilgileriniz gibi diğer bilgileri yalnızca dernek yönetimi değiştirebilir. Yanlış bir bilgi görürseniz yönetime haber verin.</p>
        <div className="sticky-actions"><Submit className="btn btn-primary btn-lg">💾 Bilgilerimi kaydet</Submit></div>
      </form>
    </>
  );
}
