import Link from 'next/link';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead, Hidden, AvatarAfad } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveAreaAction } from './actions';

export const metadata = { title: 'Destek Alanları' };

export default async function SupportAreasPage({ searchParams }: { searchParams: Promise<{ alan?: string; duzenle?: string }> }) {
  const u = await requirePerm('members.view');
  const sp = await searchParams;
  const sel = Number(sp.alan) || 0;
  const [areas, [st], notes] = await Promise.all([
    sql`select a.*, count(m.id)::int as n from support_areas a left join member_support_areas ma on ma.area_id = a.id
      left join members m on m.id = ma.member_id and m.status = 'aktif' and not m.system_account group by a.id order by a.is_active desc, a.sort, a.name`,
    sql`select count(*) filter (where exists (select 1 from member_support_areas x where x.member_id = m.id))::int as answered, count(*)::int as total
      from members m where m.status = 'aktif' and not m.system_account`,
    sql`select id, first_name, last_name, support_note from members where support_note is not null and status = 'aktif' and not system_account order by first_name`,
  ]);
  const area = areas.find((a) => a.id === sel);
  const people = area ? await sql`select m.id, m.first_name, m.last_name, m.photo_key, m.phone, m.afad_accredited, m.afad_expiry, un.name as unit_name
      from member_support_areas ma join members m on m.id = ma.member_id left join units un on un.id = m.unit_id
      where ma.area_id = ${sel} and m.status = 'aktif' and not m.system_account order by m.first_name, m.last_name` : [];
  const e = has(u, 'members.edit') && sp.duzenle ? areas.find((a) => a.id === Number(sp.duzenle)) : null;
  const max = Math.max(1, ...areas.map((a) => a.n));
  return (
    <>
      <PageHead title="Kim Neye Destek Olur?" sub={`Üyelerin "şu konuda yardım edebilirim" dediği alanlar. ${st.total} aktif üyeden ${st.answered} kişi seçim yaptı.`} />
      <div className="grid-2">
        <Card title="Alanlar">
          <ul className="area-bars">
            {areas.filter((a) => a.is_active || a.n).map((a) => (
              <li key={a.id} className={a.id === sel ? 'on' : ''}>
                <Link href={`/destek?alan=${a.id}`}>
                  <span className="ab-name">{a.name}{!a.is_active && <span className="muted small"> (pasif)</span>}</span>
                  <span className="ab-bar"><i style={{ width: `${(a.n / max) * 100}%` }} /></span>
                  <b>{a.n}</b>
                </Link>
                {has(u, 'members.edit') && <Link className="ab-edit muted small" href={`/destek?duzenle=${a.id}#area-form`}>düzenle</Link>}
              </li>
            ))}
          </ul>
        </Card>
        <div>
          <Card title={area ? `${area.name} (${people.length})` : 'Bir alan seçin'}>
            {!area && <p className="muted">Soldan bir alana tıklayınca o konuda destek olabilecek üyeler burada listelenir.</p>}
            {area && !people.length && <p className="muted">Bu alanı seçen üye yok.</p>}
            <ul className="plain-list people-list">{people.map((p) => (
              <li key={p.id}><AvatarAfad m={p as any} /> <span><Link href={`/uyeler/${p.id}`}><b>{p.first_name} {p.last_name}</b></Link><br />
                <span className="muted small">{p.unit_name ?? 'Birim yok'}{p.phone ? <> · <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>{p.phone}</a></> : null}</span></span></li>
            ))}</ul>
          </Card>
          {notes.length > 0 && (
            <Card title="Üyelerin ek notları">
              <ul className="plain-list">{notes.map((n) => <li key={n.id}><Link href={`/uyeler/${n.id}`}>{n.first_name} {n.last_name}</Link>: <span className="muted">{n.support_note}</span></li>)}</ul>
            </Card>
          )}
          {has(u, 'members.edit') && (
            <Card title={e ? 'Alanı düzenle' : 'Yeni destek alanı'} id="area-form">
              <form action={saveAreaAction} className="form form-grid" key={e?.id ?? 0}>
                <Hidden id={e?.id ?? 0} />
                <label>Alan adı *<input name="name" required maxLength={80} defaultValue={e?.name ?? ''} /></label>
                <label>Tür<select name="category" defaultValue={e?.category ?? 'Saha'}><option value="Saha">Sahada</option><option value="Destek">Masa başı / destek</option></select></label>
                {e && <label className="check"><input type="checkbox" name="is_active" value="1" defaultChecked={!!e.is_active} /> Aktif (üyeler seçebilir)</label>}
                <Submit>💾 Kaydet</Submit>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
