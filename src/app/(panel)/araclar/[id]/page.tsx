import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, today } from '@/lib/util';
import { Card, PageHead, Hidden, ExpiryBadge, Kv } from '@/components/ui';
import { Submit } from '@/components/client';
import { vehicleLogAction, deleteVehicleAction } from '../actions';
import { VEHICLE_STATUS, VLOG_KINDS } from '../status';

export const metadata = { title: 'Araç' };

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm('vehicles.manage');
  const id = Number((await params).id) || 0;
  const [v] = await sql`select * from vehicles where id = ${id}`;
  if (!v) notFound();
  const log = await sql`select l.*, m.first_name, m.last_name from vehicle_log l left join members m on m.id = l.actor_id where vehicle_id = ${id} order by log_date desc, id desc limit 200`;
  const cost = log.reduce((s, l) => s + (l.cost ?? 0), 0);
  const liters = log.reduce((s, l) => s + (l.liters ?? 0), 0);
  return (
    <>
      <PageHead title={v.plate} sub={`${v.name ?? ''}${v.model_year ? ` (${v.model_year})` : ''} · ${VEHICLE_STATUS[v.status]}`}>
        <Link className="btn btn-primary" href={`/araclar/${id}/duzenle`}>✏️ Araç bilgilerini düzenle</Link>
        <a className="btn" href={`/api/export/yakit?arac=${id}`}>📊 Yakıt listesi (Excel)</a>
        <Link className="btn btn-ghost" href="/araclar">Araçlar</Link>
      </PageHead>
      <div className="grid-2">
        <Card title="Bilgiler">
          <dl className="kv">
            <Kv label="Km">{v.km?.toLocaleString('tr-TR')}</Kv>
            <Kv label="Muayene"><ExpiryBadge show d={v.inspection_expiry} /></Kv>
            <Kv label="Trafik sigortası"><ExpiryBadge show d={v.insurance_expiry} /></Kv>
            <Kv label="Kasko"><ExpiryBadge show d={v.kasko_expiry} /></Kv>
            <Kv label="Sonraki bakım"><ExpiryBadge show d={v.next_service_date} />{v.next_service_km ? ` · ${v.next_service_km.toLocaleString('tr-TR')} km` : ''}</Kv>
          </dl>
          {v.notes && <p className="ann-body">{v.notes}</p>}
        </Card>
        <Card title="Kayıt ekle (kullanım, yakıt, bakım…)">
          <form action={vehicleLogAction} className="form form-grid">
            <Hidden id={id} />
            <label>Tarih<input type="date" name="log_date" defaultValue={today()} /></label>
            <label>Tür<select name="kind">{Object.entries(VLOG_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>Km<input type="number" name="km" min={0} /></label>
            <label>Litre (yakıt alımında)<input name="liters" inputMode="decimal" placeholder="Örn. 45,5" /></label>
            <label>Tutar (₺)<input name="cost" inputMode="decimal" /></label>
            <label className="span-2">Not<input name="note" maxLength={300} /></label>
            <Submit>Ekle</Submit>
          </form>
        </Card>
      </div>
      <Card title="Araç geçmişi" actions={<span className="muted small">Toplam gider: {cost.toLocaleString('tr-TR')} ₺{liters ? ` · Toplam yakıt: ${liters.toLocaleString('tr-TR')} L` : ''}</span>}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Tarih</th><th>Tür</th><th>Km</th><th>Litre</th><th>Tutar</th><th>Not</th><th>Kaydeden</th><th></th></tr></thead>
          <tbody>{log.map((l) => <tr key={l.id}><td>{fmtDate(l.log_date)}</td><td>{VLOG_KINDS[l.kind]}</td><td>{l.km?.toLocaleString('tr-TR')}</td><td>{l.liters != null ? l.liters.toLocaleString('tr-TR') + ' L' : ''}</td><td>{l.cost != null ? l.cost.toLocaleString('tr-TR') + ' ₺' : ''}</td><td>{l.note}</td><td className="small">{l.first_name ? `${l.first_name} ${l.last_name}` : '—'}{l.edited_at && <span className="muted"> (düzenlendi)</span>}</td><td><Link className="btn btn-sm" href={`/araclar/kayit/${l.id}`}>✏️ Düzenle / Sil</Link></td></tr>)}</tbody>
        </table></div>
        <hr />
        <form action={deleteVehicleAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Araç ve tüm geçmişi silinsin mi?">Aracı sil</Submit></form>
      </Card>
    </>
  );
}
