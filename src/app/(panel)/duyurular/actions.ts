'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm, requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { notifyAndLog, activeMemberIds } from '@/lib/push';
import { cleanDate } from '@/lib/util';

const enc = encodeURIComponent;

export async function saveAnnouncementAction(fd: FormData) {
  const u = await requirePerm('announcements.manage');
  const id = Number(fd.get('id') || 0);
  const title = String(fd.get('title') ?? '').trim().slice(0, 200), body = String(fd.get('body') ?? '').trim().slice(0, 10000);
  if (!title || !body) redirect('/duyurular?err=' + enc('Başlık ve metin zorunludur.'));
  const d = { title, body, pinned: !!fd.get('pinned'), requires_ack: !!fd.get('requires_ack'), expires_at: cleanDate(fd.get('expires_at')) };
  let aid = id;
  if (id) await sql`update announcements set ${sql(d)} where id = ${id}`;
  else aid = (await sql`insert into announcements ${sql({ ...d, created_by: u.id })} returning id`)[0].id;
  if (!id) await sql`insert into announcement_reads (announcement_id, member_id) values (${aid}, ${u.id}) on conflict do nothing`;
  await audit(id ? 'announcement.update' : 'announcement.create', 'announcement', aid, title);
  let info = '';
  if (fd.get('notify') && u.perms.has('notify.send')) {
    const r = await notifyAndLog(await activeMemberIds(), '📢 ' + title, body.slice(0, 140), `/duyurular#d${aid}`, 'Duyuru · aktif üyeler', u.id);
    info = '&info=' + enc(`Bildirim ${r.ok} cihaza gönderildi.`);
  }
  redirect(`/duyurular?ok=${enc('Duyuru yayınlandı.')}${info}#d${aid}`);
}

export async function ackAction(fd: FormData) {
  const u = await requireUser();
  const id = Number(fd.get('id'));
  await sql`insert into announcement_reads (announcement_id, member_id) values (${id}, ${u.id}) on conflict do nothing`;
  redirect(`/duyurular#d${id}`);
}

export async function deleteAnnouncementAction(fd: FormData) {
  await requirePerm('announcements.manage');
  const id = Number(fd.get('id'));
  await sql`delete from announcements where id = ${id}`;
  await audit('announcement.delete', 'announcement', id);
  redirect('/duyurular?ok=' + enc('Duyuru silindi.'));
}
