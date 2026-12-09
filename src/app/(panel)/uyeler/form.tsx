import Link from 'next/link';
import { BLOOD_TYPES } from '@/lib/util';
import { Card, PageHead, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveMemberAction } from './actions';

export function MemberForm({ m, sens, err, units }: { m: Record<string, any> | null; sens: boolean; err?: string; units: { id: number; name: string; is_active: boolean }[] }) {
  const d = m ?? { status: 'aktif' };
  const v = (k: string) => (d[k] ?? '') as string;
  return (
    <>
      <PageHead title={m ? `${m.first_name} ${m.last_name} · Düzenle` : 'Yeni Üye'}>
        <Link className="btn btn-ghost" href={m ? `/uyeler/${m.id}` : '/uyeler'}>Vazgeç</Link>
      </PageHead>
      {err && <div className="alert alert-error">{err}</div>}
      <form action={saveMemberAction} className="form">
        <Hidden id={m?.id ?? 0} />
        <Card title="Kişisel bilgiler">
          <div className="form-grid">
            <label>Ad *<input name="first_name" required maxLength={80} defaultValue={v('first_name')} /></label>
            <label>Soyad *<input name="last_name" required maxLength={80} defaultValue={v('last_name')} /></label>
            {sens && <label>T.C. Kimlik No<input name="tc" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} defaultValue={v('tc')} autoComplete="off" /></label>}
            {sens && <label>Doğum tarihi<input type="date" name="birth_date" defaultValue={v('birth_date')} /></label>}
            <label>Cinsiyet<select name="gender" defaultValue={v('gender')}><option value="">—</option><option>Kadın</option><option>Erkek</option></select></label>
            <label>Telefon<input type="tel" name="phone" maxLength={30} defaultValue={v('phone')} placeholder="05xx xxx xx xx" /></label>
            <label>E-posta<input type="email" name="email" maxLength={150} defaultValue={v('email')} /></label>
            <label>Meslek<input name="profession" maxLength={120} defaultValue={v('profession')} /></label>
            <label>Ehliyet sınıfı<input name="driving_license" maxLength={40} defaultValue={v('driving_license')} placeholder="B, C, D…" /></label>
            {sens && <label className="span-2">Adres<textarea name="address" rows={2} maxLength={500} defaultValue={v('address')} /></label>}
            <label className="span-2">Fotoğraf<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
              {m?.photo_key && <span className="check"><input type="checkbox" name="remove_photo" value="1" /> Mevcut fotoğrafı kaldır</span>}</label>
          </div>
        </Card>
        <Card title="Üyelik">
          <div className="form-grid">
            <label>Üye no<input name="member_no" maxLength={20} defaultValue={v('member_no')} /></label>
            <label>Derneğe katılım tarihi<input type="date" name="join_date" defaultValue={v('join_date')} /></label>
            <label>Durum<select name="status" defaultValue={v('status')}><option value="aktif">Aktif</option><option value="pasif">Pasif</option></select></label>
            <label>Birim<select name="unit_id" defaultValue={d.unit_id ?? ''}><option value="">— Birim seçilmedi —</option>{units.map((x) => <option key={x.id} value={x.id}>{x.name}{x.is_active ? '' : ' (pasif)'}</option>)}</select></label>
            <label className="check"><input type="checkbox" name="is_operational" value="1" defaultChecked={!!d.is_operational} /> Operasyonel (sahaya çıkabilir)</label>
            <label className="span-2">Notlar (yalnızca yöneticiler görür)<textarea name="notes" rows={2} maxLength={2000} defaultValue={v('notes')} /></label>
          </div>
        </Card>
        {sens && (
          <Card title="Sağlık & acil durum" className="card-alert">
            <p className="muted small">Bu bilgiler veritabanında şifreli saklanır ve yalnızca yetkili roller görür.</p>
            <div className="form-grid">
              <label>Kan grubu<select name="blood_type" defaultValue={v('blood_type')}><option value="">—</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select></label>
              <span />
              <label>Kullandığı ilaçlar<textarea name="medications" rows={2} maxLength={1000} defaultValue={v('medications')} /></label>
              <label>Alerjiler<textarea name="allergies" rows={2} maxLength={1000} defaultValue={v('allergies')} /></label>
              <label className="span-2">Kronik hastalık / sağlık notu<textarea name="health_notes" rows={2} maxLength={1000} defaultValue={v('health_notes')} /></label>
              <label>Acil durumda aranacak kişi<input name="emergency_name" maxLength={120} defaultValue={v('emergency_name')} /></label>
              <label>Yakınlık<input name="emergency_relation" maxLength={60} defaultValue={v('emergency_relation')} /></label>
              <label>Acil durum telefonu<input type="tel" name="emergency_phone" maxLength={30} defaultValue={v('emergency_phone')} /></label>
            </div>
          </Card>
        )}
        <Card title="Lisans & akreditasyon">
          <div className="form-grid">
            <label className="check span-2"><input type="checkbox" name="afad_accredited" value="1" defaultChecked={!!d.afad_accredited} /> AFAD tarafından akredite</label>
            <label>AFAD belge no<input name="afad_no" maxLength={60} defaultValue={v('afad_no')} /></label>
            <label>Akreditasyon tarihi<input type="date" name="afad_date" defaultValue={v('afad_date')} /></label>
            <label>Akreditasyon bitişi<input type="date" name="afad_expiry" defaultValue={v('afad_expiry')} /></label>
            <span />
            <label className="check span-2"><input type="checkbox" name="first_aid" value="1" defaultChecked={!!d.first_aid} /> İlk yardım lisansı var</label>
            <label>İlk yardım belge no<input name="first_aid_no" maxLength={60} defaultValue={v('first_aid_no')} /></label>
            <label>Geçerlilik bitişi<input type="date" name="first_aid_expiry" defaultValue={v('first_aid_expiry')} /></label>
            <label className="check span-2"><input type="checkbox" name="radio" value="1" defaultChecked={!!d.radio} /> Telsiz lisansı var</label>
            <label>Sınıf<input name="radio_class" maxLength={40} defaultValue={v('radio_class')} placeholder="A, B, C / Amatör…" /></label>
            <label>Çağrı işareti<input name="radio_callsign" maxLength={30} defaultValue={v('radio_callsign')} /></label>
            <label>Belge no<input name="radio_no" maxLength={60} defaultValue={v('radio_no')} /></label>
            <label>Geçerlilik bitişi<input type="date" name="radio_expiry" defaultValue={v('radio_expiry')} /></label>
          </div>
        </Card>
        <div className="form-actions"><Submit className="btn btn-primary btn-lg">💾 Kaydet</Submit></div>
      </form>
    </>
  );
}
