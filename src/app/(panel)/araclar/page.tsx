import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, today } from '@/lib/util';
import { Card, PageHead, ExpiryBadge } from '@/components/ui';
import { VEHICLE_STATUS } from './status';
import { VehicleForm } from './form';

export const metadata = { title: 'Araçlar' };

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ yeni?: string; yil?: string }> }) {
  await requirePerm('vehicles.manage');
  const sp = await searchParams;
  const thisYear = Number(today().slice(0, 4));
  const year = Math.min(Number(sp.yil) || thisYear, thisYear);
  const [rows, fuel] = await Promise.all([
    sql`select * from vehicles order by status = 'pasif', plate`,
    sql`select l.*, v.plate, m.first_name, m.last_name from vehicle_log l join vehicles v on v.id = l.vehicle_id left join members m on m.id = l.actor_id
      where l.kind = 'yakit' and l.log_date >= ${`${year}-01-01`} and l.log_date < ${`${year + 1}-01-01`} order by l.log_date desc, l.id desc`,
  ]);
  const fl = fuel.reduce((s, l) => s + (l.liters ?? 0), 0);
  const fc = fuel.reduce((s, l) => s + (l.cost ?? 0), 0);
  return (
    <>
      <PageHead title="Araçlar" sub="Dernek araçları. Muayene, sigorta ve bakım tarihi yaklaşınca uyarı gelir.">
        <Link className="btn btn-primary" href="/araclar?yeni=1#vehicle-form">➕ Araç ekle</Link>
      </PageHead>
      {sp.yeni && <VehicleForm v={null} />}
      <Card>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Araç</th><th>Durum</th><th>Km</th><th>Muayene</th><th>Trafik sigortası</th><th>Kasko</th><th>Bakım</th></tr></thead>
          <tbody>{rows.map((v) => (
            <tr key={v.id}>
              <td><Link href={`/araclar/${v.id}`}><b>{v.plate}</b></Link> <Link className="small" href={`/araclar/${v.id}/duzenle`}>✏️ düzenle</Link><br /><span className="muted small">{v.name}{v.model_year ? ` (${v.model_year})` : ''}</span></td>
              <td><span className={`badge ${v.status === 'hazir' ? 'badge-green' : v.status === 'pasif' ? 'badge-gray' : 'badge-red'}`}>{VEHICLE_STATUS[v.status]}</span></td>
              <td>{v.km?.toLocaleString('tr-TR') ?? '—'}</td>
              <td><ExpiryBadge show d={v.inspection_expiry} /></td><td><ExpiryBadge show d={v.insurance_expiry} /></td><td><ExpiryBadge show d={v.kasko_expiry} /></td>
              <td><ExpiryBadge show d={v.next_service_date} />{v.next_service_km ? <span className="muted small"> / {v.next_service_km.toLocaleString('tr-TR')} km{v.km && v.km >= v.next_service_km ? ' ⚠' : ''}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!rows.length && <p className="muted">Kayıtlı araç yok.</p>}
      </Card>
      <Card title={`⛽ Yakıt alımları — ${year}`} actions={<a className="btn btn-sm btn-primary" href={`/api/export/yakit?yil=${year}`}>📊 Excel indir</a>}>
        <div className="tabs">
          <Link href={`/araclar?yil=${year - 1}`}>‹ {year - 1}</Link>
          {year < thisYear && <Link href={`/araclar?yil=${year + 1}`}>{year + 1} ›</Link>}
        </div>
        <p className="muted small">Yakıt alımı eklemek için aracın sayfasını açın, türü <b>Yakıt</b> seçip litre ve tutarı yazın. Toplam: <b>{fl.toLocaleString('tr-TR')} L</b> · <b>{fc.toLocaleString('tr-TR')} ₺</b></p>
        {fuel.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Tarih</th><th>Araç</th><th>Litre</th><th>Tutar</th><th>Km</th><th>Not</th><th>Kaydeden</th><th></th></tr></thead>
            <tbody>{fuel.map((l) => (
              <tr key={l.id}><td className="nowrap">{fmtDate(l.log_date)}</td><td><Link href={`/araclar/${l.vehicle_id}`}>{l.plate}</Link></td>
                <td>{l.liters != null ? l.liters.toLocaleString('tr-TR') + ' L' : '—'}</td><td>{l.cost != null ? l.cost.toLocaleString('tr-TR') + ' ₺' : '—'}</td>
                <td>{l.km?.toLocaleString('tr-TR') ?? ''}</td><td className="small">{l.note}</td>
                <td className="small">{l.first_name ? `${l.first_name} ${l.last_name}` : '—'}</td><td><Link className="btn btn-sm" href={`/araclar/kayit/${l.id}`}>✏️</Link></td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted">Bu yıl yakıt kaydı yok.</p>}
      </Card>
    </>
  );
}
