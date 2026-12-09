import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { BASE, EVENT_CATS, fmtDate } from '@/lib/util';
import { Card, PageHead, Hidden, MemberLink, Avatar } from '@/components/ui';
import { Submit } from '@/components/client';
import { rsvpAction, deleteEventAction, markAttendedAction } from '../actions';
import { EventForm } from '../form';

export const metadata = { title: 'Etkinlik' };

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ duzenle?: string }> }) {
  const u = await requireUser();
  const id = Number((await params).id) || 0;
  const [e] = await sql`select e.*, t.name as training_name from events e left join trainings t on t.id = e.training_id where e.id = ${id}`;
  if (!e) notFound();
  const rsvps = await sql`select r.*, m.first_name, m.last_name, m.photo_key, m.id as member_id from event_rsvps r join members m on m.id = r.member_id where r.event_id = ${id} order by m.first_name`;
  const mine = rsvps.find((r) => r.member_id === u.id);
  const going = rsvps.filter((r) => r.status === 'katilacak');
  const manage = has(u, 'events.manage');
  const past = (e.end_at ?? e.start_at) < new Date().toISOString().replace('T', ' ').slice(0, 19);
  const multi = e.end_at && e.end_at.slice(0, 10) !== e.start_at.slice(0, 10);
  const time = e.all_day ? 'Tüm gün' : e.start_at.slice(11, 16) + (e.end_at ? '–' + e.end_at.slice(11, 16) : '');
  const people = manage ? await sql`select id, first_name, last_name from members where not system_account and status = 'aktif' order by first_name` : [];
  const trainings = manage && (await searchParams).duzenle ? await sql`select id, name from trainings where is_active order by name` : null;

  return (
    <>
      <PageHead title={e.title} sub={<>{EVENT_CATS[e.category]} · {fmtDate(e.start_at)}{multi ? ' – ' + fmtDate(e.end_at) : ''} · {time}{e.location ? ' · ' + e.location : ''}</>}>
        <a className="btn btn-ghost" href={`${BASE}/api/takvim/${id}`}>Telefon takvimine ekle</a>
        {manage && <Link className="btn" href={`/takvim/${id}?duzenle=1#event-form`}>✏️ Düzenle</Link>}
        <Link className="btn btn-ghost" href={`/takvim?ym=${e.start_at.slice(0, 7)}`}>Takvime dön</Link>
      </PageHead>
      <div className="grid-2">
        <Card title="Ayrıntılar" className={`event-detail cat-${e.category}`}>
          {e.description ? <p className="ann-body">{e.description}</p> : <p className="muted">Açıklama yok.</p>}
          {e.training_name && <p className="small">Bağlı eğitim: <b>{e.training_name}</b> — katılanların eğitim kaydına işlenir.</p>}
        </Card>
        {e.rsvp_enabled && (
          <Card title="Katılım" actions={<span className="badge badge-dark">{going.length}{e.capacity ? ` / ${e.capacity}` : ''} kişi</span>}>
            {!past ? (
              <>
                <p>Durumunuz: {mine ? <b>{mine.status === 'katilacak' ? 'Katılacağım' : 'Katılmayacağım'}</b> : <span className="muted">henüz bildirmediniz</span>}</p>
                <div className="actions">
                  <form action={rsvpAction}><Hidden id={id} status="katilacak" /><Submit className={`btn btn-go ${mine?.status === 'katilacak' ? 'selected' : ''}`}>✓ Katılacağım</Submit></form>
                  <form action={rsvpAction}><Hidden id={id} status="katilmayacak" /><Submit className={`btn btn-no ${mine?.status === 'katilmayacak' ? 'selected' : ''}`}>✗ Katılamayacağım</Submit></form>
                </div>
              </>
            ) : <p className="muted">Etkinlik sona erdi.</p>}
            <hr />
            <div className="tags">{going.map((r) => <span key={r.member_id} className="chip">{r.first_name} {r.last_name}</span>)}</div>
            {!going.length && <p className="muted small">Henüz katılım bildiren yok.</p>}
          </Card>
        )}
      </div>

      {manage && (
        <Card title="Katılım listesi (yoklama)" actions={<span className="muted small">Etkinlik sonrası gerçekten gelenleri işaretleyin</span>}>
          <form action={markAttendedAction} className="form">
            <Hidden id={id} />
            <div className="att-list">
              {people.map((p) => {
                const r = rsvps.find((x) => x.member_id === p.id);
                const checked = r?.attended ?? (r?.status === 'katilacak');
                return (
                  <div key={p.id} className="att-row" data-name={`${p.first_name} ${p.last_name}`.toLocaleLowerCase('tr')}>
                    <input type="hidden" name="listed" value={p.id} />
                    <label className="att-main">
                      <input type="checkbox" name="attended" value={p.id} defaultChecked={!!checked} className="att-check" />
                      <span className="tick" aria-hidden="true" />
                      <Avatar m={p as any} />
                      <span><strong>{p.first_name} {p.last_name}</strong><br /><span className="muted small">{r ? (r.status === 'katilacak' ? 'Katılacağını bildirdi' : 'Katılamayacağını bildirdi') : 'Bildirim yok'}{r?.attended ? ' · Katıldı ✓' : ''}</span></span>
                    </label>
                  </div>
                );
              })}
            </div>
            {e.training_id && <label className="check"><input type="checkbox" name="record_training" value="1" defaultChecked /> İşaretlenenlere “{e.training_name}” eğitim kaydını ekle</label>}
            <Submit>💾 Katılımı kaydet</Submit>
          </form>
          <hr />
          <form action={deleteEventAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Etkinlik silinsin mi?">Etkinliği sil</Submit></form>
        </Card>
      )}
      {trainings && <EventForm e={e} trainings={trainings as any} canNotify={has(u, 'notify.send')} />}
      {!manage && going.length > 0 && <p className="muted small">Katılımcılar: {going.map((r) => <MemberLink key={r.member_id} m={r as any} />).length}</p>}
    </>
  );
}
