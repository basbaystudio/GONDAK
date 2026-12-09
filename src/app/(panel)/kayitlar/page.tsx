import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime } from '@/lib/util';
import { Card, PageHead } from '@/components/ui';

export const metadata = { title: 'İşlem Kayıtları' };
const PER = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ s?: string; q?: string }> }) {
  await requirePerm('audit.view');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.s) || 1);
  const q = (sp.q ?? '').trim().slice(0, 60);
  const where = q ? sql`where a.action ilike ${'%' + q + '%'} or a.details ilike ${'%' + q + '%'} or (m.first_name || ' ' || m.last_name) ilike ${'%' + q + '%'}` : sql``;
  const rows = await sql`select a.*, m.first_name, m.last_name from audit_log a left join members m on m.id = a.actor_id ${where}
    order by a.id desc limit ${PER + 1} offset ${(page - 1) * PER}`;
  const more = rows.length > PER;
  const qs = (p: number) => `/kayitlar?s=${p}${q ? '&q=' + encodeURIComponent(q) : ''}`;
  return (
    <>
      <PageHead title="Kim Ne Yaptı? (Kayıtlar)" sub="Panelde yapılan her değişiklik burada: kim, ne zaman, ne yaptı." />
      <Card>
        <form className="filters"><input name="q" defaultValue={q} placeholder="İşlem, kişi veya ayrıntı ara" /><button className="btn">Ara</button></form>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Tarih</th><th>Kişi</th><th>İşlem</th><th>Ayrıntı</th><th>IP</th></tr></thead>
          <tbody>{rows.slice(0, PER).map((a) => (
            <tr key={a.id}><td className="nowrap">{fmtDateTime(a.created_at)}</td><td>{a.first_name ? `${a.first_name} ${a.last_name}` : <span className="muted">—</span>}</td>
              <td><code>{a.action}</code>{a.entity_id ? <span className="muted small"> #{a.entity_id}</span> : null}</td><td className="small">{a.details}</td><td className="muted small">{a.ip}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="pager">{page > 1 && <Link className="btn btn-sm" href={qs(page - 1)}>‹ Önceki</Link>}<span className="muted">Sayfa {page}</span>{more && <Link className="btn btn-sm" href={qs(page + 1)}>Sonraki ›</Link>}</div>
      </Card>
    </>
  );
}
