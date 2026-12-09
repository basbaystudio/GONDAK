import Link from 'next/link';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead } from '@/components/ui';
import { UnitForm } from './form';

export const metadata = { title: 'Birimler' };

export default async function UnitsPage() {
  const u = await requirePerm('members.view', 'members.edit');
  const units = await sql`select un.*, l.first_name as l_first, l.last_name as l_last,
      count(m.id) filter (where m.status = 'aktif')::int as active, count(m.id) filter (where m.status = 'aktif' and m.is_operational)::int as op,
      count(m.id) filter (where m.status = 'aktif' and m.is_operational and m.availability = 'musait')::int as ready
    from units un left join members l on l.id = un.leader_id left join members m on m.unit_id = un.id and not m.system_account
    group by un.id, l.id order by un.is_active desc, un.sort, un.name`;
  const [{ none }] = await sql`select count(*)::int as none from members where unit_id is null and status = 'aktif' and not system_account`;
  const people = has(u, 'members.edit') ? await sql`select id, first_name, last_name from members where status = 'aktif' and not system_account order by first_name` : [];
  return (
    <>
      <PageHead title="Birimler" sub="Üyelerin bağlı olduğu ekipler (ör. Arama Kurtarma, Lojistik). Birime dokunup üyelerini görün." />
      <div className="unit-grid">
        {units.map((x) => (
          <Link key={x.id} href={`/birimler/${x.id}`} className={`card unit-card ${x.is_active ? '' : 'muted'}`}>
            <h2>{x.name}{!x.is_active && <span className="badge"> Pasif</span>}</h2>
            {x.description && <p className="muted small">{x.description}</p>}
            <p className="small">Sorumlu: <b>{x.l_first ? `${x.l_first} ${x.l_last}` : '—'}</b></p>
            <div className="unit-stats"><span><b>{x.active}</b> aktif</span><span><b>{x.op}</b> operasyonel</span><span><b>{x.ready}</b> şu an müsait</span></div>
          </Link>
        ))}
        {none > 0 && (
          <Link href="/uyeler?birim=0&status=aktif" className="card unit-card unit-none">
            <h2>Birimi olmayanlar</h2>
            <p className="small"><b>{none}</b> aktif üyeye henüz birim atanmamış.</p>
          </Link>
        )}
      </div>
      {has(u, 'members.edit') && <UnitForm unit={null} people={people as any} />}
      {!units.length && <Card><p className="muted">Henüz birim yok.</p></Card>}
    </>
  );
}
