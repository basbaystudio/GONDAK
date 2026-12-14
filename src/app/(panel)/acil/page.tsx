import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime, today } from '@/lib/util';
import { Card, PageHead } from '@/components/ui';
import { Submit } from '@/components/client';
import { createCalloutAction } from './actions';

export const metadata = { title: 'Acil Çağrılar' };

export default async function CalloutsPage() {
  const u = await requireUser();
  const rows = await sql`select c.*,
      count(r.*) filter (where r.response = 'geliyor')::int as go, count(r.*) filter (where r.response = 'gecikmeli')::int as late,
      count(r.*) filter (where r.response = 'gelemiyor')::int as no, max(case when r.member_id = ${u.id} then r.response end) as mine
    from callouts c left join callout_responses r on r.callout_id = c.id and r.member_id in (select id from members where not system_account) group by c.id order by c.status = 'acik' desc, c.created_at desc limit 40`;
  const [{ ready }] = await sql`select count(*)::int as ready from members where status = 'aktif' and is_operational and not system_account and availability = 'musait'`;
  return (
    <>
      <PageHead title="Acil Çağrı" sub={`Olay olduğunda tüm üyelere telefon bildirimi gönderilir. Şu an müsait operasyonel üye: ${ready}`}>
        {(has(u, 'members.view') || has(u, 'operations.manage')) && <a className="btn" href={`/api/export/gorevler?yil=${today().slice(0, 4)}`}>📊 Katılım sayıları (Excel)</a>}
      </PageHead>
      {has(u, 'callout.send') && (
        <Card title="🚨 Yeni acil çağrı" className="card-alert">
          <form action={createCalloutAction} className="form form-grid">
            <label className="span-2">Olay / başlık *<input name="title" required maxLength={200} placeholder="Örn. Kayıp kişi araması — Sarıköy" /></label>
            <label>Olay yeri<input name="location" maxLength={200} /></label>
            <label>Toplanma noktası<input name="meet_point" maxLength={200} placeholder="Örn. Dernek binası" /></label>
            <label>Toplanma tarihi<input type="date" name="meet_date" defaultValue={today()} /></label>
            <label>Toplanma saati<input type="time" name="meet_time" /></label>
            <label className="span-2">Açıklama / malzeme notu<textarea name="message" rows={2} maxLength={2000} /></label>
            <p className="span-2 small"><b>Bildirim birim ayrımı yapılmadan tüm aktif üyelere gider</b> ve telefonda acil (titreşimli, ekranda kalan) bildirim olarak görünür.</p>
            <div className="span-2"><Submit className="btn btn-danger btn-lg" confirm="Acil çağrı başlatılsın mı? Tüm aktif üyelerin telefonuna acil bildirim gider.">ÇAĞRIYI BAŞLAT</Submit></div>
          </form>
        </Card>
      )}
      <Card title="Çağrılar">
        {!rows.length && <p className="muted">Henüz çağrı yok.</p>}
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Çağrı</th><th>Durum</th><th>Geliyor</th><th>Gecikmeli</th><th>Gelemiyor</th><th>Yanıtım</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><td><Link href={`/acil/${c.id}`}><b>{c.title}</b></Link><br /><span className="muted small">{fmtDateTime(c.created_at)}{c.location ? ' · ' + c.location : ''}</span></td>
              <td>{c.status === 'acik' ? <span className="badge badge-red live">AÇIK</span> : <span className="badge badge-gray">Kapalı</span>}</td>
              <td>{c.go}</td><td>{c.late}</td><td>{c.no}</td><td>{c.mine ? RESP[c.mine] : c.status === 'acik' && !u.system_account ? <Link className="btn btn-sm btn-primary" href={`/acil/${c.id}`}>🚨 Yanıtla</Link> : '—'}</td></tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}
const RESP: Record<string, string> = { geliyor: '✓ Geliyorum', gecikmeli: '⏱ Gecikmeli', gelemiyor: '✗ Gelemiyorum' };
