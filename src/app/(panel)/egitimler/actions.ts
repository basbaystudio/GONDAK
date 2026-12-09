'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { putFile, deleteFile, MAX_UPLOAD } from '@/lib/storage';
import { randomToken } from '@/lib/crypto';

/** Rozet görseli: şeffaflık korunarak 256px PNG'ye çevrilir */
async function badgeFrom(f: FormDataEntryValue | null): Promise<Buffer | 'err' | null> {
  if (!f || typeof f === 'string' || !f.size) return null;
  if (f.size > MAX_UPLOAD) return 'err';
  try {
    const sharp = (await import('sharp')).default;
    return await sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 40_000_000 }).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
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
  if (!d.name) redirect('/egitimler?err=' + encodeURIComponent('Eğitim adı zorunludur.'));
  const badge = await badgeFrom(fd.get('badge'));
  if (badge === 'err') redirect('/egitimler?err=' + encodeURIComponent('Rozet görseli okunamadı (PNG, JPG, WEBP veya SVG, en fazla 10 MB).'));
  const old = id ? (await sql`select badge_key from trainings where id = ${id}`)[0]?.badge_key : null;
  let badge_key: string | null | undefined;
  if (badge) { badge_key = `badges/${randomToken(12)}.png`; await putFile(badge_key, badge, 'image/png'); }
  else if (fd.get('badge_remove')) badge_key = null;
  const row = badge_key === undefined ? d : { ...d, badge_key };
  if (id) await sql`update trainings set ${sql(row)} where id = ${id}`;
  else await sql`insert into trainings ${sql(row)}`;
  if (badge_key !== undefined && old && !old.startsWith('rozetler/')) await deleteFile(old);
  await audit(id ? 'training.update' : 'training.create', 'training', id || null, d.name);
  redirect('/egitimler?ok=' + encodeURIComponent('Eğitim kaydedildi.'));
}

export async function deleteTrainingAction(fd: FormData) {
  await requirePerm('trainings.manage');
  const id = Number(fd.get('id'));
  const [{ c }] = await sql`select count(*)::int as c from member_trainings where training_id = ${id}`;
  if (c) {
    await sql`update trainings set is_active = false where id = ${id}`;
    redirect('/egitimler?info=' + encodeURIComponent(`${c} üye kaydı olduğu için silinmedi, pasife alındı.`));
  }
  await sql`delete from trainings where id = ${id}`;
  await audit('training.delete', 'training', id);
  redirect('/egitimler?ok=' + encodeURIComponent('Eğitim silindi.'));
}
