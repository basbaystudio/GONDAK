import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Avatar, Card, PageHead, Hidden } from '@/components/ui';
import { Submit, AttendanceTools } from '@/components/client';
import { saveAttendanceAction } from '../actions';

export const metadata = { title: 'Yoklama' };

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm('attendance.manage');
  const id = Number((await params).id) || 0;
  const [mt] = await sql`select * from meetings where id = ${id}`;
  if (!mt) notFound();
  const rec = new Map((await sql`select * from attendance where meeting_id = ${id}`).map((a) => [a.member_id, a]));
  const people = await sql`select members.id, first_name, last_name, photo_key, (select name from units where units.id = members.unit_id) as unit_name, status from members
    where not system_account and (status = 'aktif' or id in (select member_id from attendance where meeting_id = ${id})) order by first_name, last_name`;
  return (
    <form action={saveAttendanceAction} className="form attendance-form">
      <Hidden id={id} />
      <PageHead title="Yoklama" sub={`${[...rec.values()].filter((a) => a.present).length} / ${people.length} katıldı (kayıtlı)`}>
        <Submit>💾 Kaydet</Submit>
      </PageHead>
      <Card className="form-inline">
        <label>Tarih<input type="date" name="meeting_date" defaultValue={mt.meeting_date} /></label>
        <label>Başlık<input name="title" defaultValue={mt.title} maxLength={200} /></label>
        <label className="grow">Not<input name="notes" defaultValue={mt.notes ?? ''} maxLength={2000} placeholder="Gündem, alınan kararlar…" /></label>
      </Card>
      <AttendanceTools total={people.length} />
      <div className="att-list">
        {people.map((p) => {
          const r = rec.get(p.id);
          return (
            <div key={p.id} className="att-row" data-name={`${p.first_name} ${p.last_name}`.toLocaleLowerCase('tr')}>
              <input type="hidden" name="listed" value={p.id} />
              <label className="att-main">
                <input type="checkbox" name="present" value={p.id} defaultChecked={!!r?.present} className="att-check" />
                <span className="tick" aria-hidden="true" />
                <Avatar m={p as any} />
                <span><strong>{p.first_name} {p.last_name}</strong><br /><span className="muted small">{p.unit_name ?? ''}{p.status === 'pasif' ? ' · Pasif' : ''}</span></span>
              </label>
              <label className="att-excuse"><input type="checkbox" name="excused" value={p.id} defaultChecked={!!r?.excused} /> Mazeretli</label>
            </div>
          );
        })}
      </div>
      <div className="form-actions sticky-actions"><Submit className="btn btn-primary btn-lg">💾 Yoklamayı kaydet</Submit></div>
      <div className="danger-inline"><Submit className="btn btn-sm btn-danger-ghost" name="action" value="delete" confirm="Bu toplantı ve yoklaması silinsin mi?">Toplantıyı sil</Submit></div>
    </form>
  );
}
