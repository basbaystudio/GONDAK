import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime } from '@/lib/util';
import { Card, PageHead, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { updateVehicleLogAction, deleteVehicleLogAction } from '../../actions';
import { VLOG_KINDS } from '../../status';

export const metadata = { title: 'Kaydı düzenle' };

export default async function EditLogPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm('vehicles.manage');
  const lid = Number((await params).id) || 0;
  const [l] = await sql`select l.*, v.plate, a.first_name as a_first, a.last_name as a_last, e.first_name as e_first, e.last_name as e_last
    from vehicle_log l join vehicles v on v.id = l.vehicle_id left join members a on a.id = l.actor_id left join members e on e.id = l.edited_by where l.id = ${lid}`;
  if (!l) notFound();
  const num = (x: number | null) => (x == null ? '' : String(x).replace('.', ','));
  return (
    <>
      <PageHead title={`${l.plate} — kaydı düzenle`} sub={`${VLOG_KINDS[l.kind] ?? l.kind} kaydı`}>
        <Link className="btn btn-ghost" href={`/araclar/${l.vehicle_id}`}>Vazgeç</Link>
      </PageHead>
      <Card>
        <p className="small muted">
          Kaydeden: <b>{l.a_first ? `${l.a_first} ${l.a_last}` : '—'}</b> · {fmtDateTime(l.created_at)}
          {l.edited_at && <><br />Son düzenleyen: <b>{l.e_first ? `${l.e_first} ${l.e_last}` : '—'}</b> · {fmtDateTime(l.edited_at)}</>}
        </p>
        <form action={updateVehicleLogAction} className="form form-grid">
          <Hidden log_id={lid} />
          <label>Tarih<input type="date" name="log_date" defaultValue={l.log_date} required /></label>
          <label>Tür<select name="kind" defaultValue={l.kind}>{Object.entries(VLOG_KINDS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label>Km<input type="number" name="km" min={0} defaultValue={l.km ?? ''} /></label>
          <label>Litre (yakıt alımında)<input name="liters" inputMode="decimal" defaultValue={num(l.liters)} /></label>
          <label>Tutar (₺)<input name="cost" inputMode="decimal" defaultValue={num(l.cost)} /></label>
          <label className="span-2">Not<input name="note" maxLength={300} defaultValue={l.note ?? ''} /></label>
          <Submit>💾 Kaydet</Submit>
        </form>
        <hr />
        <form action={deleteVehicleLogAction}><Hidden log_id={lid} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Bu kayıt silinsin mi? Geri alınamaz.">🗑 Bu kaydı sil</Submit></form>
      </Card>
    </>
  );
}
