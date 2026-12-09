'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm, requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { notifyAndLog, activeMemberIds } from '@/lib/push';
import { cleanDate, EVENT_CATS, fmtDate, addMonths } from '@/lib/util';

const hm = (v: unknown, d: string) => (/^\d{2}:\d{2}$/.test(String(v ?? '')) ? String(v) : d);

export async function saveEventAction(fd: FormData) {
  const u = await requirePerm('events.manage');
  const id = Number(fd.get('id') || 0);
  const date = cleanDate(fd.get('date'));
  const allDay = !!fd.get('all_day');
  const st = hm(fd.get('start_time'), '09:00'), et = hm(fd.get('end_time'), '');
  const endDate = cleanDate(fd.get('end_date')) || date;
  const title = String(fd.get('title') ?? '').trim().slice(0, 200);
  if (!title || !date) redirect('/takvim?err=' + encodeURIComponent('Başlık ve tarih zorunludur.'));
  const d = {
    title,
    category: EVENT_CATS[String(fd.get('category'))] ? String(fd.get('category')) : 'diger',
    start_at: `${date} ${allDay ? '00:00' : st}:00`,
    end_at: allDay ? `${endDate} 23:59:00` : et ? `${endDate} ${et}:00` : null,
    all_day: allDay,
    location: String(fd.get('location') ?? '').slice(0, 200) || null,
    description: String(fd.get('description') ?? '').slice(0, 3000) || null,
    rsvp_enabled: !!fd.get('rsvp_enabled'),
    capacity: Number(fd.get('capacity')) > 0 ? Number(fd.get('capacity')) : null,
    training_id: Number(fd.get('training_id')) || null,
    updated_at: new Date().toISOString(),
  };
  if (d.end_at && d.end_at < d.start_at) redirect('/takvim?err=' + encodeURIComponent('Bitiş, başlangıçtan önce olamaz.'));
  let eid = id;
  if (id) { await sql`update events set ${sql(d)} where id = ${id}`; await audit('event.update', 'event', id, title); }
  else { const [r] = await sql`insert into events ${sql({ ...d, created_by: u.id })} returning id`; eid = r.id; await audit('event.create', 'event', eid, title); }
  let info = '';
  if (fd.get('notify') && u.perms.has('notify.send')) {
    const r = await notifyAndLog(await activeMemberIds(), '📅 ' + title, `${fmtDate(date)}${allDay ? '' : ' ' + st}${d.location ? ' · ' + d.location : ''}`, `/takvim/${eid}`, 'Etkinlik · aktif üyeler', u.id);
    info = `&info=${encodeURIComponent(`Bildirim ${r.ok} cihaza gönderildi.`)}`;
  }
  redirect(`/takvim/${eid}?ok=${encodeURIComponent('Etkinlik kaydedildi.')}${info}`);
}

export async function deleteEventAction(fd: FormData) {
  await requirePerm('events.manage');
  const id = Number(fd.get('id'));
  await sql`delete from events where id = ${id}`;
  await audit('event.delete', 'event', id);
  redirect('/takvim?ok=' + encodeURIComponent('Etkinlik silindi.'));
}

export async function rsvpAction(fd: FormData) {
  const u = await requireUser();
  const id = Number(fd.get('id'));
  const status = fd.get('status') === 'katilacak' ? 'katilacak' : 'katilmayacak';
  const [e] = await sql`select e.*, (select count(*)::int from event_rsvps r where r.event_id = e.id and r.status = 'katilacak') as going from events e where id = ${id}`;
  if (!e || !e.rsvp_enabled) redirect(`/takvim/${id}`);
  if (status === 'katilacak' && e.capacity && e.going >= e.capacity) {
    const [mine] = await sql`select status from event_rsvps where event_id = ${id} and member_id = ${u.id}`;
    if (mine?.status !== 'katilacak') redirect(`/takvim/${id}?err=` + encodeURIComponent('Kontenjan dolu.'));
  }
  await sql`insert into event_rsvps (event_id, member_id, status) values (${id}, ${u.id}, ${status})
    on conflict (event_id, member_id) do update set status = excluded.status, updated_at = now()`;
  redirect(`/takvim/${id}?ok=` + encodeURIComponent(status === 'katilacak' ? 'Katılımınız kaydedildi.' : 'Katılmayacağınız kaydedildi.'));
}

/** Etkinliğe katılanları işaretler; etkinlik bir eğitime bağlıysa eğitim kaydını otomatik ekler */
export async function markAttendedAction(fd: FormData) {
  const u = await requirePerm('events.manage');
  const id = Number(fd.get('id'));
  const [e] = await sql`select * from events where id = ${id}`;
  if (!e) redirect('/takvim');
  const attended = new Set(fd.getAll('attended').map(Number));
  const listed = fd.getAll('listed').map(Number);
  for (const mid of listed) {
    await sql`insert into event_rsvps (event_id, member_id, status, attended) values (${id}, ${mid}, ${attended.has(mid) ? 'katilacak' : 'katilmayacak'}, ${attended.has(mid)})
      on conflict (event_id, member_id) do update set attended = excluded.attended, updated_at = now()`;
  }
  let added = 0;
  if (e.training_id && fd.get('record_training')) {
    const [tr] = await sql`select * from trainings where id = ${e.training_id}`;
    const done = e.start_at.slice(0, 10);
    const exp = tr?.validity_months ? addMonths(done, tr.validity_months) : null;
    for (const mid of attended) {
      const [exists] = await sql`select 1 from member_trainings where member_id = ${mid} and event_id = ${id}`;
      if (exists) continue;
      await sql`insert into member_trainings (member_id, training_id, completed_date, expiry_date, provider, event_id, created_by)
        values (${mid}, ${e.training_id}, ${done}, ${exp}, 'GÖNDAK', ${id}, ${u.id})`;
      added++;
    }
  }
  await audit('event.attendance', 'event', id, `${attended.size} katılım, ${added} eğitim kaydı`);
  redirect(`/takvim/${id}?ok=` + encodeURIComponent(`Katılım kaydedildi${added ? `, ${added} üyeye eğitim kaydı eklendi` : ''}.`));
}
