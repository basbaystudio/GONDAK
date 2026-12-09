import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, fmtDateTime, ITEM_STATUS, today } from '@/lib/util';
import { Card, PageHead, Hidden, ExpiryBadge, Kv } from '@/components/ui';
import { Submit } from '@/components/client';
import { assignItemAction, maintenanceAction, deleteItemAction } from '../actions';
import { ItemForm } from '../form';

export const metadata = { title: 'Malzeme' };
const ACT: Record<string, string> = { kayit: 'Kayıt', guncelleme: 'Güncelleme', zimmet: 'Zimmet', iade: 'İade', bakim: 'Bakım' };

export default async function ItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ duzenle?: string }> }) {
  await requirePerm('inventory.manage');
  const id = Number((await params).id) || 0;
  const [i] = await sql`select i.*, m.first_name, m.last_name from inventory_items i left join members m on m.id = i.assigned_to where i.id = ${id}`;
  if (!i) notFound();
  const [log, members] = await Promise.all([
    sql`select l.*, m.first_name, m.last_name, a.first_name as a_first, a.last_name as a_last from inventory_log l
      left join members m on m.id = l.member_id left join members a on a.id = l.actor_id where l.item_id = ${id} order by l.id desc limit 50`,
    sql`select id, first_name, last_name from members where status = 'aktif' and not system_account order by first_name`,
  ]);
  return (
    <>
      <PageHead title={i.name} sub={[i.category, i.serial_no && 'SN ' + i.serial_no].filter(Boolean).join(' · ')}>
        <Link className="btn" href={`/envanter/${id}?duzenle=1#item-form`}>✏️ Düzenle</Link>
        <Link className="btn btn-ghost" href="/envanter">Envanter</Link>
      </PageHead>
      {(await searchParams).duzenle && <ItemForm item={i} />}
      <div className="grid-2">
        <Card title="Bilgiler">
          <dl className="kv">
            <Kv label="Durum">{ITEM_STATUS[i.status]}</Kv>
            <Kv label="Adet">{i.quantity}</Kv>
            <Kv label="Konum">{i.location}</Kv>
            <Kv label="Zimmet">{i.first_name ? <><Link href={`/uyeler/${i.assigned_to}`}>{i.first_name} {i.last_name}</Link> <span className="muted small">({fmtDate(i.assigned_at)})</span></> : 'Depoda'}</Kv>
            <Kv label="Son bakım">{fmtDate(i.last_maintenance)}</Kv>
            <Kv label="Sonraki bakım">{i.next_maintenance && <ExpiryBadge show d={i.next_maintenance} />}</Kv>
            <Kv label="Son kullanma">{i.expiry_date && <ExpiryBadge show d={i.expiry_date} />}</Kv>
          </dl>
          {i.notes && <p className="ann-body">{i.notes}</p>}
        </Card>
        <div>
          <Card title={i.assigned_to ? 'İade al / başkasına zimmetle' : 'Zimmetle'}>
            <form action={assignItemAction} className="form">
              <Hidden id={id} />
              <label>Üye<select name="member_id" defaultValue={i.assigned_to ?? ''}><option value="">— Depoya iade —</option>{members.map((m) => <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>)}</select></label>
              <label>Not<input name="note" maxLength={300} /></label>
              <Submit>💾 Kaydet</Submit>
            </form>
          </Card>
          <Card title="Bakım yapıldı">
            <form action={maintenanceAction} className="form form-grid">
              <Hidden id={id} />
              <label>Bakım tarihi<input type="date" name="done" defaultValue={today()} /></label>
              <label>Sonraki bakım<input type="date" name="next" /></label>
              <label className="span-2">Not<input name="note" maxLength={300} /></label>
              <Submit>Bakımı kaydet</Submit>
            </form>
          </Card>
        </div>
      </div>
      <Card title="Geçmiş">
        <ul className="plain-list">{log.map((l) => (
          <li key={l.id}><span className="muted small">{fmtDateTime(l.created_at)}</span> · <b>{ACT[l.action] ?? l.action}</b>{l.first_name ? ` → ${l.first_name} ${l.last_name}` : ''}{l.note ? ` · ${l.note}` : ''} <span className="muted small">({l.a_first ?? ''} {l.a_last ?? ''})</span></li>
        ))}</ul>
        <hr />
        <form action={deleteItemAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Malzeme kaydı silinsin mi?">Malzemeyi sil</Submit></form>
      </Card>
    </>
  );
}
