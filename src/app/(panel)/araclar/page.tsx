import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead, ExpiryBadge } from '@/components/ui';
import { VEHICLE_STATUS } from './status';
import { VehicleForm } from './form';

export const metadata = { title: 'Araçlar' };

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ yeni?: string }> }) {
  await requirePerm('vehicles.manage');
  const rows = await sql`select * from vehicles order by status = 'pasif', plate`;
  return (
    <>
      <PageHead title="Araçlar" sub="Dernek araçları. Muayene, sigorta ve bakım tarihi yaklaşınca uyarı gelir.">
        <Link className="btn btn-primary" href="/araclar?yeni=1#vehicle-form">➕ Araç ekle</Link>
      </PageHead>
      {(await searchParams).yeni && <VehicleForm v={null} />}
      <Card>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Araç</th><th>Durum</th><th>Km</th><th>Muayene</th><th>Trafik sigortası</th><th>Kasko</th><th>Bakım</th></tr></thead>
          <tbody>{rows.map((v) => (
            <tr key={v.id}>
              <td><Link href={`/araclar/${v.id}`}><b>{v.plate}</b></Link><br /><span className="muted small">{v.name}{v.model_year ? ` (${v.model_year})` : ''}</span></td>
              <td><span className={`badge ${v.status === 'hazir' ? 'badge-green' : v.status === 'pasif' ? 'badge-gray' : 'badge-red'}`}>{VEHICLE_STATUS[v.status]}</span></td>
              <td>{v.km?.toLocaleString('tr-TR') ?? '—'}</td>
              <td><ExpiryBadge show d={v.inspection_expiry} /></td><td><ExpiryBadge show d={v.insurance_expiry} /></td><td><ExpiryBadge show d={v.kasko_expiry} /></td>
              <td><ExpiryBadge show d={v.next_service_date} />{v.next_service_km ? <span className="muted small"> / {v.next_service_km.toLocaleString('tr-TR')} km{v.km && v.km >= v.next_service_km ? ' ⚠' : ''}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!rows.length && <p className="muted">Kayıtlı araç yok.</p>}
      </Card>
    </>
  );
}
