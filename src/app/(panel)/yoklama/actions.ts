'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cleanDate } from '@/lib/util';

export async function createMeetingAction(fd: FormData) {
  const u = await requirePerm('attendance.manage');
  const date = cleanDate(fd.get('meeting_date'));
  if (!date) redirect('/yoklama?err=' + encodeURIComponent('Toplantı tarihi gerekli.'));
  const title = String(fd.get('title') || '').trim().slice(0, 200) || 'Haftalık toplantı';
  const [m] = await sql`insert into meetings (title, meeting_date, location, created_by) values (${title}, ${date}, ${String(fd.get('location') || '').slice(0, 150) || null}, ${u.id}) returning id`;
  await audit('meeting.create', 'meeting', m.id, `${title} ${date}`);
  redirect(`/yoklama/${m.id}`);
}

export async function saveAttendanceAction(fd: FormData) {
  await requirePerm('attendance.manage');
  const id = Number(fd.get('id'));
  if (fd.get('action') === 'delete') {
    await sql`delete from meetings where id = ${id}`;
    await audit('meeting.delete', 'meeting', id);
    redirect('/yoklama?ok=' + encodeURIComponent('Toplantı silindi.'));
  }
  const listed = [...new Set(fd.getAll('listed').map(Number))];
  const present = new Set(fd.getAll('present').map(Number));
  const excused = new Set(fd.getAll('excused').map(Number));
  await sql.begin(async (tx) => {
    await tx`delete from attendance where meeting_id = ${id}`;
    const rows = listed.map((mid) => ({ meeting_id: id, member_id: mid, present: present.has(mid), excused: !present.has(mid) && excused.has(mid) }));
    if (rows.length) await tx`insert into attendance ${tx(rows)}`;
    await tx`update meetings set title = ${String(fd.get('title') || '').slice(0, 200) || 'Toplantı'}, meeting_date = coalesce(${cleanDate(fd.get('meeting_date'))}::date, meeting_date),
      notes = ${String(fd.get('notes') || '').slice(0, 2000) || null} where id = ${id}`;
  });
  await audit('meeting.attendance', 'meeting', id, `${[...present].filter((x) => listed.includes(x)).length} katılım`);
  redirect(`/yoklama/${id}?ok=` + encodeURIComponent(`Yoklama kaydedildi: ${[...present].filter((x) => listed.includes(x)).length} kişi katıldı.`));
}
