import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime, fmtDate, nowLocal } from '@/lib/util';
import { cleanSchedule, availableAt } from '@/lib/schedule';
import { Card, PageHead, Hidden, Avatar, Avail } from '@/components/ui';
import { Submit, AutoRefresh } from '@/components/client';
import { respondAction, closeCalloutAction } from '../actions';
import { audienceLabel, inAudience, kindOf } from '@/lib/callout';

export const metadata = { title: 'Acil Çağrı' };

export default async function CalloutPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const id = Number((await params).id) || 0;
  const [c] = await sql`select c.*, m.first_name, m.last_name from callouts c left join members m on m.id = c.created_by where c.id = ${id}`;
  if (!c) notFound();
  const [inAud] = await sql`select 1 from members m where m.id = ${u.id} and ${inAudience(c.audience)}`;
  if (!inAud && !has(u, 'callout.send') && !has(u, 'operations.manage')) notFound();
  const audLabel = await audienceLabel(c.audience);
  const k = kindOf(c.kind);
  const people = await sql`select m.id, m.first_name, m.last_name, m.photo_key, un.name as unit_name, m.weekly_availability, m.phone, m.blood_type, m.availability, m.is_operational,
      r.response, r.eta_minutes, r.note, r.updated_at
    from members m left join units un on un.id = m.unit_id left join callout_responses r on r.member_id = m.id and r.callout_id = ${id}
    where not m.system_account and m.status = 'aktif' and (r.member_id is not null or ${inAudience(c.audience)})
    order by r.updated_at nulls last, m.first_name`;
  const mine = people.find((p) => p.id === u.id);
  const now = nowLocal();
  const open = c.status === 'acik';
  const sens = has(u, 'members.sensitive'), manage = has(u, 'callout.send');
  const col = (k: string | null) => people.filter((p) => (p.response ?? null) === k);
  const cols: [string | null, string, string][] = [['geliyor', 'Geliyor', 'go'], ['gecikmeli', 'Gecikmeli', 'late'], ['gelemiyor', 'Gelemiyor', 'no'], [null, 'Yanıt bekleniyor', 'wait']];

  return (
    <>
      {open && <AutoRefresh seconds={15} />}
      <PageHead title={<>{open && <span className="badge badge-red live">AÇIK</span>} {c.title}</>} sub={`${k.icon} ${k.label} · ${fmtDateTime(c.created_at)} · ${c.first_name ?? ''} ${c.last_name ?? ''} · Gönderilen: ${audLabel}`}>
        <Link className="btn btn-ghost" href="/acil">Tüm çağrılar</Link>
      </PageHead>
      <div className="grid-2">
        <Card title={c.kind === 'toplanti' ? 'Toplantı bilgisi' : 'Olay bilgisi'} className="card-alert">
          <dl className="kv">
            {c.location && <><dt>{c.kind === 'toplanti' ? 'Yer' : 'Olay yeri'}</dt><dd>{c.location}</dd></>}
            {c.meet_point && <><dt>Toplanma noktası</dt><dd><b>{c.meet_point}</b></dd></>}
            {c.meet_at && <><dt>Toplanma</dt><dd><b>{fmtDate(c.meet_at)} {c.meet_at.slice(11, 16)}</b></dd></>}
          </dl>
          {c.message && <p className="ann-body">{c.message}</p>}
        </Card>
        <Card title="Yanıtınız">
          {open && !u.system_account && !inAud ? (
            <p className="small muted">Bu çağrı <b>{audLabel}</b> grubuna gönderildi; siz bu grupta değilsiniz.</p>
          ) : open && u.system_account ? (
            <p className="small"><b>Şu an yönetici (admin) hesabıyla girdiniz.</b> Bu hesap bir üye değildir, bu yüzden çağrıya yanıt veremez. Yanıt vermek için <b>kendi üye hesabınızla</b> giriş yapın.</p>
          ) : open ? (
            <>
              {mine?.response && <p>Şu anki yanıtınız: <b>{mine.response === 'geliyor' ? 'Geliyorum' : mine.response === 'gecikmeli' ? `${mine.eta_minutes} dk gecikmeli` : 'Gelemiyorum'}</b> — değiştirebilirsiniz.</p>}
              <div className="respond">
                <form action={respondAction}><Hidden id={id} response="geliyor" /><Submit className="btn btn-go btn-lg">✓ GELİYORUM</Submit></form>
                <form action={respondAction} className="respond-late"><Hidden id={id} response="gecikmeli" />
                  <select name="eta" defaultValue="30" aria-label="Kaç dakikada">{[15, 30, 45, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n} dk</option>)}</select>
                  <Submit className="btn btn-late btn-lg">⏱ SONRA GELİRİM</Submit></form>
                <form action={respondAction}><Hidden id={id} response="gelemiyor" /><Submit className="btn btn-no btn-lg">✗ GELEMİYORUM</Submit></form>
              </div>
            </>
          ) : <p className="muted">Bu çağrı {c.closed_at ? fmtDateTime(c.closed_at) : ''} tarihinde kapatıldı.</p>}
        </Card>
      </div>

      <section className="board">
        {cols.map(([k, label, cls]) => {
          const list = col(k);
          return (
            <div key={cls} className={`board-col ${cls}`}>
              <h3>{label} <span>{list.length}</span></h3>
              <ul>{list.map((p) => (
                <li key={p.id} className="board-card">
                  <Avatar m={p as any} />
                  <div>
                    <strong>{p.first_name} {p.last_name}</strong>{p.unit_name && <span className="muted small"> · {p.unit_name}</span>}
                    <div className="small muted">
                      {p.response === 'gecikmeli' && <b>~{p.eta_minutes} dk · </b>}
                      {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>{p.phone}</a>}
                      {sens && p.blood_type && <span className="badge badge-red">{p.blood_type}</span>}
                    </div>
                    {!p.response && <Avail v={p.availability} />}
                    {!p.response && (() => { const a = availableAt(cleanSchedule(p.weekly_availability), now); return a === null ? null : <span className={`small ${a ? 'text-green' : 'muted'}`}> · {a ? 'Planına göre şu an müsait' : 'Planına göre şu an müsait değil'}</span>; })()}
                    {p.note && <div className="small">“{p.note}”</div>}
                  </div>
                </li>
              ))}</ul>
            </div>
          );
        })}
      </section>

      {manage && open && (
        <Card title="Çağrıyı kapat">
          <form action={closeCalloutAction} className="form">
            <Hidden id={id} />
            {has(u, 'operations.manage') && <label className="check"><input type="checkbox" name="make_op" value="1" defaultChecked={c.kind !== 'toplanti'} /> Görev kaydı oluştur (gelenler otomatik eklenir)</label>}
            <Submit className="btn btn-danger" confirm="Çağrı kapatılsın mı?">Çağrıyı kapat</Submit>
          </form>
        </Card>
      )}
    </>
  );
}
