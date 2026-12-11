import Link from 'next/link';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, OP_KINDS, today } from '@/lib/util';
import { Card, PageHead, MemberLink } from '@/components/ui';
import { OperationForm } from './form';

export const metadata = { title: 'Görev Kayıtları' };

export default async function OperationsPage({ searchParams }: { searchParams: Promise<{ yil?: string; yeni?: string }> }) {
  const u = await requirePerm('members.view', 'operations.manage');
  const sp = await searchParams;
  const year = Number(sp.yil) || Number(today().slice(0, 4));
  const from = `${year}-01-01`, to = `${year + 1}-01-01`;
  const [ops, top, [tot]] = await Promise.all([
    sql`select o.*, count(om.*)::int as people, coalesce(sum(om.hours), 0)::float as hours from operations o left join operation_members om on om.operation_id = o.id
      where o.start_at >= ${from} and o.start_at < ${to} group by o.id order by o.start_at desc`,
    sql`select m.id, m.first_name, m.last_name, count(*)::int as ops, coalesce(sum(om.hours), 0)::float as hours from operation_members om
      join operations o on o.id = om.operation_id join members m on m.id = om.member_id where o.start_at >= ${from} and o.start_at < ${to}
      group by m.id order by hours desc, ops desc limit 15`,
    sql`select count(distinct o.id)::int as ops, coalesce(sum(om.hours), 0)::float as hours from operations o left join operation_members om on om.operation_id = o.id where o.start_at >= ${from} and o.start_at < ${to}`,
  ]);
  return (
    <>
      <PageHead title="Görevler (operasyonlar)" sub={`Katıldığımız arama kurtarma ve destek görevleri. ${year}: ${tot.ops} görev, ${tot.hours} gönüllü saati.`}>
        <Link className="btn btn-ghost" href={`/gorevler?yil=${year - 1}`}>‹ {year - 1}</Link>
        {year < Number(today().slice(0, 4)) && <Link className="btn btn-ghost" href={`/gorevler?yil=${year + 1}`}>{year + 1} ›</Link>}
        {has(u, 'operations.manage') && <Link className="btn btn-primary" href="/gorevler?yeni=1#op-form">➕ Görev ekle</Link>}
        <a className="btn" href={`/api/export/gorevler?yil=${year}`}>📊 Excel ({year})</a>
      </PageHead>
      {sp.yeni && has(u, 'operations.manage') && <OperationForm op={null} />}
      <div className="grid-2">
        <Card title="Görevler" count={ops.length}>
          {!ops.length && <p className="muted">Bu yıl görev kaydı yok.</p>}
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Tarih</th><th>Görev</th><th>Kişi</th><th>Saat</th></tr></thead>
            <tbody>{ops.map((o) => (
              <tr key={o.id}><td className="nowrap">{fmtDate(o.start_at)}</td><td><Link href={`/gorevler/${o.id}`}><b>{o.title}</b></Link><br /><span className="muted small">{OP_KINDS[o.kind]}{o.location ? ' · ' + o.location : ''}</span></td><td>{o.people}</td><td>{o.hours}</td></tr>
            ))}</tbody>
          </table></div>
        </Card>
        <Card title="En çok katkı veren gönüllüler">
          <ol className="rank">{top.map((m) => <li key={m.id}><MemberLink m={m as any} /> <span className="muted small">{m.ops} görev · {m.hours} saat</span></li>)}</ol>
          {!top.length && <p className="muted">Kayıt yok.</p>}
        </Card>
      </div>
    </>
  );
}
