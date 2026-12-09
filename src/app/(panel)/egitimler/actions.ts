'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { putFile, deleteFile, MAX_UPLOAD } from '@/lib/storage';
import { randomToken } from '@/lib/crypto';
import { cleanDate, addMonths } from '@/lib/util';

/** Rozet görseli: kenar boşlukları kırpılır, şeffaflık korunarak 320px kare PNG'ye çevrilir */
async function badgeFrom(f: FormDataEntryValue | null): Promise<Buffer | 'err' | null> {
  if (!f || typeof f === 'string' || !f.size) return null;
  if (f.size > MAX_UPLOAD) return 'err';
  try {
    const sharp = (await import('sharp')).default;
    const trimmed = await sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate().trim().png().toBuffer().catch(() => null);
    const src = trimmed ?? Buffer.from(await f.arrayBuffer());
    return await sharp(src).resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer();
  } catch { return 'err'; }
}

export async function saveTrainingAction(fd: FormData) {
  await requirePerm('trainings.manage');
  const id = Number(fd.get('id') || 0);
  const d = {
    name: String(fd.get('name') ?? '').trim().slice(0, 150),
    category: String(fd.get('category') ?? '').trim().slice(0, 80) || null,
    description: String(fd.get('description') ?? '').slice(0, 2000) || null,
    validity_months: Number(fd.get('validity_months')) > 0 ? Number(fd.get('validity_months')) : null,
    is_core: !!fd.get('is_core'),
    is_active: id ? !!fd.get('is_active') : true,
  };
  const formUrl = id ? `/egitimler/${id}` : '/egitimler/yeni';
  if (!d.name) redirect(formUrl + '?err=' + encodeURIComponent('Eğitim adı zorunludur.'));
  const [dupe] = await sql`select id from trainings where lower(name) = lower(${d.name}) and id <> ${id}`;
  if (dupe) redirect(formUrl + '?err=' + encodeURIComponent('Bu isimde bir eğitim zaten var.'));
  const badge = await badgeFrom(fd.get('badge'));
  if (badge === 'err') redirect(formUrl + '?err=' + encodeURIComponent('Rozet görseli okunamadı (PNG, JPG, WEBP veya SVG, en fazla 10 MB).'));
  const old = id ? (await sql`select badge_key from trainings where id = ${id}`)[0]?.badge_key : null;
  let badge_key: string | null | undefined;
  if (badge) { badge_key = `badges/${randomToken(12)}.png`; await putFile(badge_key, badge, 'image/png'); }
  else if (fd.get('badge_remove')) badge_key = null;
  const row = badge_key === undefined ? d : { ...d, badge_key };
  let tid = id;
  if (id) await sql`update trainings set ${sql(row)} where id = ${id}`;
  else tid = (await sql`insert into trainings ${sql(row)} returning id`)[0].id;
  if (badge_key !== undefined && old && !old.startsWith('rozetler/')) await deleteFile(old);
  await audit(id ? 'training.update' : 'training.create', 'training', tid, d.name + (badge ? ' (rozet yüklendi)' : ''));
  redirect(`/egitimler/${tid}?ok=` + encodeURIComponent(id ? 'Eğitim kaydedildi.' : 'Eğitim oluşturuldu. Aşağıdan bu eğitimi alan üyeleri işaretleyebilirsiniz.'));
}

/** mode=pasif: gizler, kayıtlar kalır · mode=sil: eğitimi, rozetini ve üyelerdeki kayıtlarını kalıcı siler */
export async function deleteTrainingAction(fd: FormData) {
  await requirePerm('trainings.manage');
  const id = Number(fd.get('id'));
  const [t] = await sql`select name, badge_key from trainings where id = ${id}`;
  if (!t) redirect('/egitimler');
  if (fd.get('mode') === 'pasif') {
    await sql`update trainings set is_active = false where id = ${id}`;
    await audit('training.update', 'training', id, `${t.name} pasife alındı`);
    redirect('/egitimler?ok=' + encodeURIComponent(`"${t.name}" pasife alındı. Üyelerdeki kayıtlar duruyor; istediğinizde yeniden açabilirsiniz.`));
  }
  const [{ c }] = await sql`select count(*)::int as c from member_trainings where training_id = ${id}`;
  await sql`delete from trainings where id = ${id}`; // üye kayıtları cascade ile silinir
  if (t.badge_key && !t.badge_key.startsWith('rozetler/')) await deleteFile(t.badge_key).catch(() => {});
  await audit('training.delete', 'training', id, `${t.name}${c ? ` (${c} üye kaydıyla birlikte)` : ''}`);
  redirect('/egitimler?ok=' + encodeURIComponent(`"${t.name}" silindi${c ? `, ${c} üye kaydı da kaldırıldı` : ''}.`));
}

/** Eğitimi seçilen üyelere toplu işler (aynı tarihli kayıt varsa tekrar eklemez) */
export async function bulkAssignTrainingAction(fd: FormData) {
  const u = await requirePerm('trainings.manage');
  const id = Number(fd.get('id'));
  const [t] = await sql`select * from trainings where id = ${id}`;
  if (!t) redirect('/egitimler');
  const done = cleanDate(fd.get('completed_date'));
  if (!done) redirect(`/egitimler/${id}?err=` + encodeURIComponent('Eğitim tarihi zorunludur.') + '#toplu');
  const ids = [...new Set(fd.getAll('member').map(Number).filter(Boolean))];
  if (!ids.length) redirect(`/egitimler/${id}?err=` + encodeURIComponent('En az bir üye seçin.') + '#toplu');
  const exp = t.validity_months ? addMonths(done!, t.validity_months) : null;
  const provider = String(fd.get('provider') ?? '').trim().slice(0, 150) || null;
  const r = await sql`insert into member_trainings (member_id, training_id, completed_date, expiry_date, provider, created_by)
    select m.id, ${id}, ${done}, ${exp}, ${provider}, ${u.id} from members m
    where m.id = any(${ids}::int[]) and not m.system_account
      and not exists (select 1 from member_trainings x where x.member_id = m.id and x.training_id = ${id} and x.completed_date = ${done})`;
  await audit('training.bulk', 'training', id, `${r.count} üye, ${done}`);
  redirect(`/egitimler/${id}?ok=` + encodeURIComponent(`${r.count} üyeye “${t.name}” eğitimi işlendi${r.count < ids.length ? ` (${ids.length - r.count} üyede zaten vardı)` : ''}.`));
}
