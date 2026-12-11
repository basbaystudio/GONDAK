import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { today, fmtDate, addMonths } from '@/lib/util';
import { Card, PageHead, MemberLink } from '@/components/ui';
import { Submit } from '@/components/client';
import { createMeetingAction } from './actions';

export const metadata = { title: 'Toplantı Yoklaması' };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  await requirePerm('attendance.manage');
  const period = (await searchParams).period ?? 'year';
  const since = period === '3m' ? addMonths(today(), -3) : period === 'all' ? '1900-01-01' : today().slice(0, 4) + '-01-01';
  const meetings = await sql`select mt.*, (select count(*) filter (where present)::int from attendance a where a.meeting_id = mt.id) as p,
      (select count(*)::int from attendance a where a.meeting_id = mt.id) as t
    from meetings mt where meeting_date >= ${since} order by meeting_date desc, id desc`;
  const stats = await sql`
    select m.id, m.first_name, m.last_name, m.status,
      count(*) filter (where a.present)::int as came,
      count(*) filter (where a.member_id is not null and not a.present and not a.excused)::int as missed,
      count(*) filter (where a.member_id is not null and not a.present and a.excused)::int as excused,
      count(a.member_id)::int as total
    from members m
    left join attendance a on a.member_id = m.id and a.meeting_id in (select id from meetings where meeting_date >= ${since})
    where not m.system_account
    group by m.id having m.status = 'aktif' or count(a.member_id) > 0
    order by came desc, m.first_name`;
  return (
    <>
      <PageHead title="Toplantı Yoklaması" sub="Haftalık toplantılarda kimin geldiğini işaretleyin. Bu sayfayı sadece yetkililer görür.">
        <a className="btn btn-primary" href={`/api/export/yoklama?period=${period}`}>📊 Excel indir</a>
      </PageHead>
      <Card title="Yeni yoklama başlat">
        <form action={createMeetingAction} className="form form-inline">
          <label>Tarih<input type="date" name="meeting_date" required defaultValue={today()} /></label>
          <label>Başlık<input name="title" defaultValue="Haftalık toplantı" maxLength={200} /></label>
          <label>Yer<input name="location" maxLength={150} placeholder="Dernek merkezi" /></label>
          <Submit>Yoklamayı aç</Submit>
        </form>
      </Card>
      <div className="tabs">
        {[['3m', 'Son 3 ay'], ['year', 'Bu yıl'], ['all', 'Tümü']].map(([k, v]) => <Link key={k} className={period === k ? 'active' : ''} href={`/yoklama?period=${k}`}>{v}</Link>)}
      </div>
      <div className="grid-2 grid-wide-first">
        <Card title="Üye katılım istatistikleri">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Üye</th><th className="num">Geldi</th><th className="num">Gelmedi</th><th className="num">Mazeretli</th><th>Katılım</th></tr></thead>
            <tbody>{stats.map((s) => {
              const rate = s.total ? Math.round((s.came * 100) / s.total) : null;
              return (
                <tr key={s.id} className={s.status === 'pasif' ? 'is-passive' : ''}>
                  <td><MemberLink m={s as any} /></td><td className="num"><strong>{s.came}</strong></td><td className="num">{s.missed}</td><td className="num">{s.excused}</td>
                  <td className="rate">{rate !== null ? <><progress className={`bar ${rate < 50 ? 'low' : ''}`} max={100} value={rate} /> %{rate}</> : <span className="muted">—</span>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </Card>
        <Card title="Toplantılar" count={meetings.length}>
          {!meetings.length && <p className="muted">Bu dönemde toplantı yok.</p>}
          <ul className="list">{meetings.map((mt) => (
            <li key={mt.id}><Link href={`/yoklama/${mt.id}`}><strong>{fmtDate(mt.meeting_date)}</strong> · {mt.title}</Link><span className="badge badge-dark">{mt.p}/{mt.t}</span></li>
          ))}</ul>
        </Card>
      </div>
    </>
  );
}
