'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';

const enc = encodeURIComponent;

export async function saveAreaAction(fd: FormData) {
  await requirePerm('members.edit');
  const id = Number(fd.get('id') || 0);
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  if (!name) redirect('/destek?err=' + enc('Alan adı zorunludur.'));
  const [dupe] = await sql`select id from support_areas where lower(name) = lower(${name}) and id <> ${id}`;
  if (dupe) redirect('/destek?err=' + enc('Bu isimde bir alan zaten var.'));
  const d = { name, category: fd.get('category') === 'Destek' ? 'Destek' : 'Saha', is_active: id ? !!fd.get('is_active') : true };
  if (id) await sql`update support_areas set ${sql(d)} where id = ${id}`;
  else await sql`insert into support_areas ${sql({ ...d, sort: 100 })}`;
  await audit(id ? 'area.update' : 'area.create', 'support_area', id || null, name);
  redirect('/destek?ok=' + enc('Destek alanı kaydedildi.'));
}
