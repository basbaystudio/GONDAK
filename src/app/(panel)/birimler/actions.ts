'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';

const enc = encodeURIComponent;

export async function saveUnitAction(fd: FormData) {
  await requirePerm('members.edit');
  const id = Number(fd.get('id') || 0);
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  if (!name) redirect('/birimler?err=' + enc('Birim adı zorunludur.'));
  const [dupe] = await sql`select id from units where lower(name) = lower(${name}) and id <> ${id}`;
  if (dupe) redirect('/birimler?err=' + enc('Bu isimde bir birim zaten var.'));
  const d = {
    name, description: String(fd.get('description') ?? '').slice(0, 255) || null,
    sort: Number(fd.get('sort')) || 0, is_active: id ? !!fd.get('is_active') : true,
    leader_id: Number(fd.get('leader_id')) || null,
  };
  let uid = id;
  if (id) await sql`update units set ${sql(d)} where id = ${id}`;
  else uid = (await sql`insert into units ${sql(d)} returning id`)[0].id;
  // Sorumlu üye bu birimde değilse birime alınır
  if (d.leader_id) await sql`update members set unit_id = ${uid}, updated_at = now() where id = ${d.leader_id}`;
  await audit(id ? 'unit.update' : 'unit.create', 'unit', uid, name);
  redirect(`/birimler/${uid}?ok=` + enc('Birim kaydedildi.'));
}

/** Birimin üye listesini toplu günceller: işaretlenenler bu birime alınır, işareti kaldırılanlar birimsiz kalır */
export async function setUnitMembersAction(fd: FormData) {
  await requirePerm('members.edit');
  const id = Number(fd.get('id'));
  const ids = fd.getAll('member').map(Number).filter(Boolean);
  await sql.begin(async (tx) => {
    await tx`update members set unit_id = null, updated_at = now() where unit_id = ${id} and not (id = any(${ids}::int[]))`;
    if (ids.length) await tx`update members set unit_id = ${id}, updated_at = now() where id = any(${ids}::int[]) and not system_account`;
    await tx`update units set leader_id = null where id = ${id} and leader_id is not null and not (leader_id = any(${ids}::int[]))`;
  });
  await audit('unit.members', 'unit', id, `${ids.length} üye`);
  redirect(`/birimler/${id}?ok=` + enc('Birim üyeleri kaydedildi.'));
}

export async function deleteUnitAction(fd: FormData) {
  await requirePerm('members.edit');
  const id = Number(fd.get('id'));
  const [u] = await sql`delete from units where id = ${id} returning name`;
  if (u) await audit('unit.delete', 'unit', id, u.name);
  redirect('/birimler?ok=' + enc('Birim silindi, üyeleri birimsiz kaldı.'));
}
