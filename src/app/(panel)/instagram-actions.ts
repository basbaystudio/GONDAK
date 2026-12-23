'use server';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { requirePerm } from '@/lib/auth';
import { setSetting } from '@/lib/settings';
import { audit } from '@/lib/audit';
import { deleteFile, getFile, putFile, readUpload } from '@/lib/storage';
import { getIgPosts, parseIgUrl, IG_MAX, type IgPost } from '@/lib/instagram';

const back = (k: 'ok' | 'err', m: string) => redirect(`/?${k}=${encodeURIComponent(m)}#instagram`);

/** En fazla 3 paylaşım: bağlantı + kapak resmi. Kaydedince eskiler silinir, yerine yenileri konur. */
export async function saveIgPostsAction(fd: FormData) {
  await requirePerm('announcements.manage');
  const old = await getIgPosts();
  const next: IgPost[] = [];
  const pending: { key: string; buf: Buffer }[] = [];
  for (let i = 0; i < IG_MAX; i++) {
    const link = String(fd.get(`link${i}`) ?? '').trim();
    if (!link) continue;
    const p = parseIgUrl(link);
    if (!p) back('err', `${i + 1}. bağlantı bir Instagram paylaşım bağlantısı değil.`);
    if (next.some((x) => x.code === p!.code)) continue;
    const up = await readUpload(fd.get(`img${i}`));
    if (up && 'error' in up) back('err', `${i + 1}. resim: ${up.error}`);
    const key = `instagram/${p!.code}.jpg`;
    if (up && 'buf' in up) {
      let jpg: Buffer;
      try { jpg = await sharp(up.buf).rotate().resize(600, 600, { fit: 'cover' }).jpeg({ quality: 78 }).toBuffer(); }
      catch { return back('err', `${i + 1}. resim okunamadı. JPG veya PNG deneyin.`); }
      pending.push({ key, buf: jpg });
      p!.v = Date.now();
    } else if (await getFile(key)) p!.v = old.find((o) => o.code === p!.code)?.v ?? 1;
    else back('err', `${i + 1}. paylaşım için resim seçin (paylaşımın ekran görüntüsü olabilir).`);
    next.push(p!);
  }
  for (const f of pending) await putFile(f.key, f.buf, 'image/jpeg');
  for (const o of old) if (!next.some((n) => n.code === o.code)) await deleteFile(`instagram/${o.code}.jpg`);
  await setSetting('instagram_posts', next);
  await audit('instagram.update', 'settings', null, `${next.length} paylaşım`);
  back('ok', next.length ? `Kaydedildi: ${next.length} paylaşım.` : 'Paylaşımlar kaldırıldı.');
}
