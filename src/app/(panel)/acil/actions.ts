'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm, requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { notifyAndLog } from '@/lib/push';
import { audienceLabel, audienceMemberIds, kindOf, inAudience } from '@/lib/callout';
import { cleanDate, nowLocal } from '@/lib/util';

const enc = encodeURIComponent;

export async function createCalloutAction(fd: FormData) {
  const u = await requirePerm('callout.send');
  const title = String(fd.get('title') ?? '').trim().slice(0, 200);
  if (!title) redirect('/acil?err=' + enc('Başlık zorunludur.'));
  // Kime: herkes, bir birim (unit:ID) ya da bir rol/görev (role:ID)
  const rawAud = String(fd.get('audience') ?? 'all');
  const m = rawAud.match(/^(unit|role):(\d+)$/);
  const audience = m ? `${m[1]}:${Number(m[2])}` : 'all';
  if (m) {
    const [ok] = m[1] === 'unit' ? await sql`select 1 from units where id = ${Number(m[2])}` : await sql`select 1 from roles where id = ${Number(m[2])}`;
    if (!ok) redirect('/acil?err=' + enc('Seçilen birim/rol bulunamadı.'));
  }
  const kind = fd.get('kind') === 'toplanti' ? 'toplanti' : 'olay';
  const ids = await audienceMemberIds(audience);
  if (!ids.length) redirect('/acil?err=' + enc('Seçtiğiniz grupta aktif üye yok. Çağrı gönderilmedi.'));
  const date = cleanDate(fd.get('meet_date'));
  const time = /^\d{2}:\d{2}$/.test(String(fd.get('meet_time'))) ? String(fd.get('meet_time')) : '';
  const [c] = await sql`insert into callouts ${sql({
    title, audience, kind, created_by: u.id,
    message: String(fd.get('message') ?? '').slice(0, 2000) || null,
    location: String(fd.get('location') ?? '').slice(0, 200) || null,
    meet_point: String(fd.get('meet_point') ?? '').slice(0, 200) || null,
    meet_at: time ? `${date || nowLocal().slice(0, 10)} ${time}:00` : null,
  })} returning id`;
  const label = await audienceLabel(audience);
  const k = kindOf(kind);
  const body = [String(fd.get('location') ?? ''), fd.get('meet_point') ? 'Toplanma: ' + fd.get('meet_point') : '', time ? 'Saat ' + time : ''].filter(Boolean).join(' · ') || 'Yanıt vermek için dokunun.';
  const r = await notifyAndLog(ids, `${k.icon} ${k.prefix}: ${title}`, body, `/acil/${c.id}`, `${k.label} · ${label}`, u.id, true);
  await audit('callout.create', 'callout', c.id, `${k.label}: ${title} → ${label}, ${ids.length} kişi, ${r.ok} cihaz`);
  redirect(`/acil/${c.id}?ok=` + enc(`Çağrı başlatıldı: ${label}. ${ids.length} kişiye gönderildi (${r.ok} cihaz).`));
}

export async function respondAction(fd: FormData) {
  const u = await requireUser();
  const id = Number(fd.get('id'));
  const [c] = await sql`select status, audience from callouts where id = ${id}`;
  if (!c) redirect('/acil');
  if (c.status !== 'acik') redirect(`/acil/${id}?err=` + enc('Bu çağrı kapatılmış.'));
  const [inAud] = c ? await sql`select 1 from members m where m.id = ${u.id} and ${inAudience(c.audience)}` : [];
  if (c && !inAud && !u.system_account) redirect(`/acil/${id}?err=` + enc('Bu çağrı sizin biriminize/grubunuza gönderilmedi.'));
  if (u.system_account) redirect(`/acil/${id}?err=` + enc('Yönetici (admin) hesabı üye değildir, yanıt veremez. Yanıt vermek için kendi üye hesabınızla giriş yapın.'));
  const response = ['geliyor', 'gecikmeli', 'gelemiyor'].includes(String(fd.get('response'))) ? String(fd.get('response')) : 'gelemiyor';
  const eta = response === 'gecikmeli' ? Math.min(600, Math.max(1, Number(fd.get('eta')) || 30)) : null;
  const note = String(fd.get('note') ?? '').slice(0, 200) || null;
  await sql`insert into callout_responses (callout_id, member_id, response, eta_minutes, note) values (${id}, ${u.id}, ${response}, ${eta}, ${note})
    on conflict (callout_id, member_id) do update set response = excluded.response, eta_minutes = excluded.eta_minutes, note = excluded.note, updated_at = now()`;
  redirect(`/acil/${id}?ok=` + enc('Yanıtınız iletildi.'));
}

export async function closeCalloutAction(fd: FormData) {
  const u = await requirePerm('callout.send');
  const id = Number(fd.get('id'));
  const [c] = await sql`update callouts set status = 'kapali', closed_at = now() where id = ${id} and status = 'acik' returning *`;
  if (!c) redirect(`/acil/${id}`);
  await audit('callout.close', 'callout', id, c.title);
  if (fd.get('make_op') && u.perms.has('operations.manage')) {
    const [op] = await sql`insert into operations (title, kind, start_at, location, callout_id, created_by)
      values (${c.title}, 'operasyon', ${c.meet_at ?? c.created_at.slice(0, 19)}, ${c.location}, ${id}, ${u.id}) returning id`;
    await sql`insert into operation_members (operation_id, member_id) select ${op.id}, member_id from callout_responses where callout_id = ${id} and response <> 'gelemiyor'`;
    redirect(`/gorevler/${op.id}?ok=` + enc('Çağrı kapatıldı, görev kaydı oluşturuldu. Saatleri girin.'));
  }
  redirect(`/acil/${id}?ok=` + enc('Çağrı kapatıldı.'));
}
