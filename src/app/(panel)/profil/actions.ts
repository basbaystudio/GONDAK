'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { AVAILABILITY, BLOOD_TYPES } from '@/lib/util';
import { enc } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { redirect } from 'next/navigation';
import { cleanSchedule, WEEKDAYS, type DaySlot } from '@/lib/schedule';

export async function setAvailabilityAction(v: string) {
  const u = await requireUser();
  if (!AVAILABILITY[v]) return;
  await sql`update members set availability = ${v}, availability_at = now(), availability_until = null where id = ${u.id}`;
  revalidatePath('/', 'layout');
}

/** Üyenin haftalık müsait gün ve saatleri (yalnızca kendisi düzenler) */
export async function saveWeeklyAvailabilityAction(fd: FormData) {
  const u = await requireUser();
  const raw: Record<string, DaySlot> = {};
  for (const [k] of WEEKDAYS) {
    const mode = String(fd.get(`mode_${k}`) ?? 'yok');
    if (mode === 'tum') raw[k] = { all: true };
    else if (mode === 'saat') raw[k] = { from: String(fd.get(`from_${k}`) ?? ''), to: String(fd.get(`to_${k}`) ?? '') };
  }
  const s = cleanSchedule(raw);
  const bad = WEEKDAYS.filter(([k]) => fd.get(`mode_${k}`) === 'saat' && !s[k]).map(([, n]) => n);
  await sql`update members set weekly_availability = ${sql.json(s)}, updated_at = now() where id = ${u.id}`;
  revalidatePath('/', 'layout');
  redirect('/profil?' + (bad.length ? 'err=' + encodeURIComponent(`Saat aralığı geçersiz olduğu için kaydedilmedi: ${bad.join(', ')}`) : 'ok=' + encodeURIComponent('Müsait gün ve saatleriniz kaydedildi.')) + '#musaitlik');
}

/** Üyenin derneğe destek olabileceği alanlar (yalnızca kendisi seçer) */
export async function saveSupportAreasAction(fd: FormData) {
  const u = await requireUser();
  const ids = [...new Set(fd.getAll('area').map(Number).filter(Boolean))];
  const note = String(fd.get('support_note') ?? '').trim().slice(0, 300) || null;
  await sql.begin(async (tx) => {
    await tx`delete from member_support_areas where member_id = ${u.id}`;
    if (ids.length) await tx`insert into member_support_areas (member_id, area_id) select ${u.id}, id from support_areas where id = any(${ids}::int[]) and is_active`;
    await tx`update members set support_note = ${note}, updated_at = now() where id = ${u.id}`;
  });
  revalidatePath('/', 'layout');
  redirect('/profil?ok=' + encodeURIComponent('Destek alanlarınız kaydedildi. Teşekkürler!') + '#destek');
}

/** Üyenin kendi iletişim, sağlık ve acil durum bilgileri. Yalnızca bu alanlar güncellenir. */
export async function updateMyInfoAction(fd: FormData) {
  const u = await requireUser();
  const s = (k: string, max: number) => String(fd.get(k) ?? '').trim().slice(0, max) || null;
  const email = s('email', 150);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect('/profil/duzenle?err=' + encodeURIComponent('E-posta adresi geçersiz görünüyor. Kontrol edip tekrar deneyin.'));
  const bt = String(fd.get('blood_type') ?? '');
  await sql`update members set
      phone = ${s('phone', 30)}, email = ${email}, address = ${s('address', 500)},
      profession = ${s('profession', 120)}, driving_license = ${s('driving_license', 40)},
      blood_type = ${BLOOD_TYPES.includes(bt) ? bt : null},
      medications_enc = ${enc(s('medications', 1000))}, allergies_enc = ${enc(s('allergies', 1000))}, health_notes_enc = ${enc(s('health_notes', 1000))},
      emergency_name = ${s('emergency_name', 120)}, emergency_relation = ${s('emergency_relation', 60)}, emergency_phone = ${s('emergency_phone', 30)},
      updated_at = now()
    where id = ${u.id}`;
  await audit('member.self_update', 'member', u.id);
  revalidatePath('/', 'layout');
  redirect('/profil?ok=' + encodeURIComponent('Bilgileriniz kaydedildi. Teşekkürler!'));
}
