'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { notifyAndLog, activeMemberIds, unitMemberIds } from '@/lib/push';

const TARGETS: Record<string, string> = { active: 'Aktif üyeler', operational: 'Operasyonel üyeler', all: 'Tüm hesaplar', role: 'Rol' };

export async function sendNotificationAction(fd: FormData) {
  const u = await requirePerm('notify.send');
  const title = String(fd.get('title') ?? '').trim().slice(0, 120);
  const body = String(fd.get('body') ?? '').trim().slice(0, 500);
  const link = String(fd.get('link') ?? '/').trim();
  if (!title || !body) redirect('/bildirim?err=' + encodeURIComponent('Başlık ve mesaj zorunludur.'));
  const safeLink = /^\/[a-z0-9\/?=&_-]*$/i.test(link) ? link : '/';
  const target = String(fd.get('target'));
  let ids: number[]; let label = TARGETS[target] ?? 'Aktif üyeler';
  if (target === 'role') {
    const rid = Number(fd.get('role_id'));
    const [r] = await sql`select name from roles where id = ${rid}`;
    ids = (await sql`select m.id from members m join member_roles mr on mr.member_id = m.id where mr.role_id = ${rid} and m.login_enabled`).map((x) => x.id);
    label = 'Rol: ' + (r?.name ?? '?');
  } else if (target === 'unit') {
    const uid = Number(fd.get('unit_id'));
    const [un] = await sql`select name from units where id = ${uid}`;
    ids = await unitMemberIds(uid);
    label = 'Birim: ' + (un?.name ?? '?');
  } else ids = await activeMemberIds(target === 'operational' ? 'operational' : target === 'all' ? 'all' : 'active');
  const r = await notifyAndLog(ids, title, body, safeLink, label, u.id, !!fd.get('urgent'));
  await audit('notify.send', 'notification', null, `${label}: ${title} (${r.ok}/${r.ok + r.fail})`);
  redirect('/bildirim?ok=' + encodeURIComponent(`Bildirim ${r.ok} cihaza ulaştı${r.fail ? `, ${r.fail} başarısız` : ''}.`));
}
