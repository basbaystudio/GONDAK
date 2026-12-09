import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead, Hidden, Avatar, Avail } from '@/components/ui';
import { Submit, RowFilter } from '@/components/client';
import { setUnitMembersAction, deleteUnitAction } from '../actions';
import { UnitForm } from '../form';

export const metadata = { title: 'Birim' };

export default async function UnitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ duzenle?: string }> }) {
  const u = await requirePerm('members.view', 'members.edit');
  const id = Number((await params).id) || 0;
  const [unit] = await sql`select * from units where id = ${id}`;
  if (!unit) notFound();
  const members = await sql`select id, first_name, last_name, photo_key, phone, is_operational, availability, status from members
    where unit_id = ${id} and not system_account order by status, (id = ${unit.leader_id ?? 0}) desc, first_name`;
  const edit = has(u, 'members.edit');
  const all = edit ? await sql`select m.id, m.first_name, m.last_name, m.status, m.unit_id, un.name as unit_name from members m left join units un on un.id = m.unit_id
    where not m.system_account order by m.status, m.first_name, m.last_name` : [];
  const active = members.filter((m) => m.status === 'aktif');
  return (
    <>
      <PageHead title={unit.name} sub={`${active.length} aktif üye · ${active.filter((m) => m.is_operational).length} operasyonel${unit.is_active ? '' : ' · Pasif birim'}`}>
        {edit && <Link className="btn" href={`/birimler/${id}?duzenle=1#unit-form`}>✏️ Düzenle</Link>}
        {edit && <Link className="btn btn-ghost" href={`/uyeler/yeni?birim=${id}`}>➕ Bu birime üye ekle</Link>}
        <Link className="btn btn-ghost" href="/birimler">Tüm birimler</Link>
      </PageHead>
      {unit.description && <p className="muted">{unit.description}</p>}
      {edit && (await searchParams).duzenle && <UnitForm unit={unit} people={all.filter((m) => m.status === 'aktif') as any} />}
      <Card title="Üyeler" count={members.length}>
        {!members.length && <p className="muted">Bu birimde üye yok.</p>}
        <div className="member-grid">
          {members.map((m) => (
            <Link key={m.id} href={`/uyeler/${m.id}`} className={`member-card ${m.status === 'pasif' ? 'muted' : ''}`}>
              <Avatar m={m as any} />
              <div className="mc-body">
                <strong>{m.first_name} {m.last_name}</strong>
                <span className="tags">
                  {m.id === unit.leader_id && <span className="badge badge-dark">Birim sorumlusu</span>}
                  {m.status === 'pasif' ? <span className="badge badge-gray">Pasif</span> : m.is_operational && <span className="badge badge-yellow">Operasyonel</span>}
                </span>
                <span className="small muted">{m.phone}</span>
                <Avail v={m.availability} />
              </div>
            </Link>
          ))}
        </div>
      </Card>
      {edit && (
        <Card title="Birime üye ata" actions={<span className="muted small">İşaretli üyeler bu birime alınır, başka birimdeyse oradan çıkar</span>}>
          <form action={setUnitMembersAction} className="form">
            <Hidden id={id} />
            <div className="filters"><RowFilter selector=".unit-row" placeholder="Üye ara" /></div>
            <div className="check-grid">
              {all.map((m) => (
                <label key={m.id} className="check unit-row" data-name={`${m.first_name} ${m.last_name}`.toLocaleLowerCase('tr')}>
                  <input type="checkbox" name="member" value={m.id} defaultChecked={m.unit_id === id} />
                  <span>{m.first_name} {m.last_name}{m.status === 'pasif' && <span className="muted small"> (pasif)</span>}
                    {m.unit_id && m.unit_id !== id && <span className="muted small"> · şu an: {m.unit_name}</span>}</span>
                </label>
              ))}
            </div>
            <Submit>💾 Kaydet</Submit>
          </form>
          <hr />
          <form action={deleteUnitAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm={`“${unit.name}” birimi silinsin mi? Üyeleri silinmez, birimsiz kalır.`}>Birimi sil</Submit></form>
        </Card>
      )}
    </>
  );
}
