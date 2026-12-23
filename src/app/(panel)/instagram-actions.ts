'use server';
import { redirect } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { setSetting } from '@/lib/settings';
import { audit } from '@/lib/audit';
import { parseIgUrl, type IgPost } from '@/lib/instagram';

export async function saveIgPostsAction(fd: FormData) {
  await requirePerm('announcements.manage');
  const lines = String(fd.get('links') ?? '').split(/[\s,]+/).filter(Boolean);
  const posts: IgPost[] = [];
  const bad: string[] = [];
  for (const l of lines) {
    const p = parseIgUrl(l);
    if (p && !posts.some((x) => x.code === p.code)) posts.push(p);
    else if (!p) bad.push(l);
  }
  await setSetting('instagram_posts', posts.slice(0, 12));
  await audit('instagram.update', 'settings', null, `${posts.length} paylaşım`);
  const msg = bad.length ? `Kaydedildi. Tanınmayan ${bad.length} bağlantı atlandı.` : `Kaydedildi: ${posts.length} paylaşım.`;
  redirect('/?ok=' + encodeURIComponent(msg) + '#instagram');
}
