import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ITEM_STATUS } from '@/lib/util';
import { Card, PageHead, ExpiryBadge } from '@/components/ui';
import { RowFilter } from '@/components/client';
import { ItemForm } from './form';

export const metadata = { title: 'Malzeme Envanteri' };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ yeni?: string; durum?: string }> }) {
  await requirePerm('inventory.manage');
  const sp = await searchParams;
  const st = ITEM_STATUS[sp.durum ?? ''] ? sql`where i.status = ${sp.durum!}` : sql``;
  const items = await sql`select i.*, m.first_name, m.last_name from inventory_items i left join members m on m.id = i.assigned_to ${st} order by i.category nulls last, i.name`;
  const [c] = await sql`select count(*)::int as total, coalesce(sum(quantity), 0)::int as qty, count(*) filter (where assigned_to is not null)::int as assigned,
    count(*) filter (where status in ('arizali', 'bakimda'))::int as broken,
    count(*) filter (where least(next_maintenance, expiry_date) <= current_date + 30)::int as due from inventory_items`;
  return (
    <>
      <PageHead title="Malzemeler" sub="Derneğin malzemeleri: kimde, nerede, bakımı ve son kullanma tarihi.">
        <Link className="btn btn-primary" href="/envanter?yeni=1#item-form">➕ Malzeme ekle</Link>
      </PageHead>
      <section className="stats">
        <div className="stat"><span className="stat-num">{c.total}</span><span className="stat-label">Kalem ({c.qty} adet)</span></div>
        <div className="stat stat-yellow"><span className="stat-num">{c.assigned}</span><span className="stat-label">Zimmette</span></div>
        <div className="stat stat-gray"><span className="stat-num">{c.broken}</span><span className="stat-label">Arızalı / bakımda</span></div>
        <div className="stat"><span className="stat-num">{c.due}</span><span className="stat-label">30 gün içinde bakım/SKT</span></div>
      </section>
      {sp.yeni && <ItemForm item={null} />}
      <Card>
        <div className="filters">
          <RowFilter selector=".inv-row" placeholder="Malzeme, seri no, kişi ara" />
          <div className="tabs">{[['', 'Tümü'], ...Object.entries(ITEM_STATUS)].map(([k, v]) => <Link key={k} className={`tab ${(sp.durum ?? '') === k ? 'active' : ''}`} href={k ? `/envanter?durum=${k}` : '/envanter'}>{v}</Link>)}</div>
        </div>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Malzeme</th><th>Adet</th><th>Durum</th><th>Zimmet</th><th>Bakım</th><th>SKT</th></tr></thead>
          <tbody>{items.map((i) => (
            <tr key={i.id} className="inv-row" data-name={`${i.name} ${i.serial_no ?? ''} ${i.category ?? ''} ${i.first_name ?? ''} ${i.last_name ?? ''}`.toLocaleLowerCase('tr')}>
              <td><Link href={`/envanter/${i.id}`}><b>{i.name}</b></Link><br /><span className="muted small">{[i.category, i.serial_no && 'SN ' + i.serial_no, i.location].filter(Boolean).join(' · ')}</span></td>
              <td>{i.quantity}</td>
              <td><span className={`badge ${i.status === 'saglam' ? 'badge-green' : i.status === 'bakimda' ? 'badge-yellow' : 'badge-red'}`}>{ITEM_STATUS[i.status]}</span></td>
              <td>{i.first_name ? <Link href={`/uyeler/${i.assigned_to}`}>{i.first_name} {i.last_name}</Link> : <span className="muted">Depoda</span>}</td>
              <td>{i.next_maintenance ? <ExpiryBadge show d={i.next_maintenance} /> : '—'}</td>
              <td>{i.expiry_date ? <ExpiryBadge show d={i.expiry_date} /> : '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!items.length && <p className="muted">Kayıt yok.</p>}
      </Card>
    </>
  );
}
