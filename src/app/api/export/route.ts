import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { dec } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { today } from '@/lib/util';

export async function GET() {
  const u = await currentUser();
  if (!u || !u.perms.has('export')) return new Response('Yetkisiz', { status: 403 });
  const sens = u.perms.has('members.sensitive');
  const list = await sql`select m.*, (select string_agg(t.name, ', ') from member_trainings mt join trainings t on t.id = mt.training_id where mt.member_id = m.id) as tr,
      (select name from units where units.id = m.unit_id) as unit_name
    from members m where not system_account order by first_name, last_name`;
  await audit('export.csv', 'member', null, `${list.length} kayıt${sens ? ' (hassas dahil)' : ''}`);
  const cols = ['Üye No', 'Ad', 'Soyad', 'Telefon', 'E-posta', 'Katılım Tarihi', 'Durum', 'Operasyonel', 'Birim', 'Müsaitlik', 'AFAD', 'AFAD Bitiş', 'İlk Yardım', 'İlk Yardım Bitiş', 'Telsiz', 'Telsiz Bitiş', 'Eğitimler'];
  if (sens) cols.push('TC Kimlik No', 'Doğum Tarihi', 'Kan Grubu', 'İlaçlar', 'Alerjiler', 'Acil Kişi', 'Acil Tel');
  const esc = (v: unknown) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // CSV formül enjeksiyonu önlemi
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const yn = (b: boolean) => (b ? 'Evet' : 'Hayır');
  const rows = list.map((m) => {
    const r: unknown[] = [m.member_no, m.first_name, m.last_name, m.phone, m.email, m.join_date, m.status, yn(m.is_operational), m.unit_name, m.availability,
      yn(m.afad_accredited), m.afad_expiry, yn(m.first_aid), m.first_aid_expiry, yn(m.radio), m.radio_expiry, m.tr];
    if (sens) r.push(dec(m.tc_enc), m.birth_date, m.blood_type, dec(m.medications_enc), dec(m.allergies_enc), m.emergency_name, m.emergency_phone);
    return r.map(esc).join(';');
  });
  const body = '﻿' + [cols.map(esc).join(';'), ...rows].join('\r\n');
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="gondak-uyeler-${today()}.csv"`, 'Cache-Control': 'no-store' } });
}
