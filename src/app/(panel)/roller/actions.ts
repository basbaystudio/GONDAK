'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { ALL_PERMS } from '@/lib/perms';

export async function saveRoleAction(fd: FormData) {
  await requirePerm('roles.manage');
  const id = Number(fd.get('id') || 0);
  if (id) {
    const [r] = await sql`select is_system from roles where id = ${id}`;
    if (!r || r.is_system) redirect('/roller?err=' + encodeURIComponent('Sistem rolü değiştirilemez.'));
  }
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  if (!name) redirect('/roller?err=' + encodeURIComponent('Rol adı zorunludur.'));
  const perms = fd.getAll('perms').map(String).filter((p) => (ALL_PERMS as string[]).includes(p));
  const d = { name, description: String(fd.get('description') ?? '').slice(0, 255) || null, permissions: sql.json(perms) };
  if (id) await sql`update roles set ${sql(d as any)} where id = ${id}`;
  else await sql`insert into roles ${sql(d as any)}`;
  await audit(id ? 'role.update' : 'role.create', 'role', id || null, `${name}: ${perms.join(', ')}`);
  redirect('/roller?ok=' + encodeURIComponent('Rol kaydedildi.'));
}

export async function deleteRoleAction(fd: FormData) {
  await requirePerm('roles.manage');
  const id = Number(fd.get('id'));
  const [r] = await sql`select is_system, name from roles where id = ${id}`;
  if (!r || r.is_system) redirect('/roller?err=' + encodeURIComponent('Sistem rolü silinemez.'));
  await sql`delete from roles where id = ${id}`;
  await audit('role.delete', 'role', id, r.name);
  redirect('/roller?ok=' + encodeURIComponent('Rol silindi.'));
}
