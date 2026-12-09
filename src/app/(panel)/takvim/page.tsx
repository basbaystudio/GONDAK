import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { today, TR_MONTHS, EVENT_CATS, addDays } from '@/lib/util';
import { Card, PageHead } from '@/components/ui';
import { EventForm } from './form';

export const metadata = { title: 'Etkinlik Takvimi' };
const DOW = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ ym?: string; yeni?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const ym = /^\d{4}-\d{2}$/.test(sp.ym ?? '') ? sp.ym! : today().slice(0, 7);
  const first = ym + '-01';
  const dow = (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const gridStart = addDays(first, -dow), gridEnd = addDays(gridStart, 41);
  const events = await sql`select * from events where start_at <= ${gridEnd + ' 23:59:59'} and coalesce(end_at, start_at) >= ${gridStart + ' 00:00:00'} order by start_at`;
  const byDay = new Map<string, any[]>();
  for (const e of events) {
    let d = e.start_at.slice(0, 10);
    const end = (e.end_at ?? e.start_at).slice(0, 10);
    for (let i = 0; d <= end && i < 60; d = addDays(d, 1), i++) byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }
  const upcoming = await sql`select e.*, (select count(*)::int from event_rsvps r where r.event_id = e.id and r.status = 'katilacak') as going
    from events e where coalesce(end_at, start_at) >= now()::timestamp order by start_at limit 8`;
  const [y, m] = ym.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const trainings = has(u, 'events.manage') ? await sql`select id, name from trainings where is_active order by name` : [];
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  return (
    <>
      <PageHead title="Takvim" sub="Eğitim, tatbikat ve toplantılar. Etkinliğe dokunup katılıp katılmayacağınızı bildirin.">
        {has(u, 'events.manage') && <Link className="btn btn-primary" href="/takvim?yeni=1#event-form">➕ Etkinlik ekle</Link>}
      </PageHead>
      <div className="cal-layout">
        <section className="card cal">
          <div className="cal-head">
            <Link className="btn btn-sm btn-ghost" href={`/takvim?ym=${prev}`} aria-label="Önceki ay">‹</Link>
            <h2>{TR_MONTHS[m]} {y}</h2>
            <Link className="btn btn-sm btn-ghost" href={`/takvim?ym=${next}`} aria-label="Sonraki ay">›</Link>
            <Link className="btn btn-sm" href="/takvim">Bugün</Link>
          </div>
          <div className="cal-grid">
            {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {days.map((d) => {
              const evs = byDay.get(d) ?? [];
              return (
                <div key={d} className={`cal-day${d.slice(0, 7) !== ym ? ' other' : ''}${d === today() ? ' today' : ''}`}>
                  <span className="cal-num">{Number(d.slice(8))}</span>
                  {evs.slice(0, 3).map((e) => <Link key={e.id} className={`cal-ev cat-${e.category}`} href={`/takvim/${e.id}`} title={e.title}>{e.title}</Link>)}
                  {evs.length > 3 && <span className="cal-more">+{evs.length - 3}</span>}
                </div>
              );
            })}
          </div>
          <div className="cal-legend">{Object.entries(EVENT_CATS).map(([k, v]) => <span key={k} className={`cat-${k}`}><i />{v}</span>)}</div>
        </section>
        <Card title="Yaklaşan etkinlikler">
          {!upcoming.length && <p className="muted">Planlanmış etkinlik yok.</p>}
          <ul className="ev-list">{upcoming.map((e) => (
            <li key={e.id}><Link href={`/takvim/${e.id}`} className={`cat-${e.category}`}>
              <span className="ev-date"><b>{Number(e.start_at.slice(8, 10))}</b>{TR_MONTHS[Number(e.start_at.slice(5, 7))].slice(0, 3)}</span>
              <span><strong>{e.title}</strong><br /><span className="muted small">{e.all_day ? 'Tüm gün' : e.start_at.slice(11, 16)}{e.location ? ' · ' + e.location : ''}{e.rsvp_enabled ? ` · ${e.going}${e.capacity ? '/' + e.capacity : ''} katılımcı` : ''}</span></span>
            </Link></li>
          ))}</ul>
        </Card>
      </div>
      {has(u, 'events.manage') && sp.yeni && <EventForm e={null} trainings={trainings as any} canNotify={has(u, 'notify.send')} />}
    </>
  );
}
