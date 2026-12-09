'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cleanDate, ITEM_STATUS, today } from '@/lib/util';

const enc = encodeURIComponent;
const s = (fd: FormData, k: string, n: number) => String(fd.get(k) ?? '').trim().slice(0, n) || null;

export async function saveItemAction(fd: FormData) {
  const u = await requirePerm('inventory.manage');
  const id = Number(fd.get('id') || 0);
  const name = s(fd, 'name', 150);
  if (!name) redirect('/envanter?err=' + enc('Malzeme adı zorunludur.'));
  const d = {
    name, category: s(fd, 'category', 80), serial_no: s(fd, 'serial_no', 80), location: s(fd, 'location', 120), notes: s(fd, 'notes', 2000),
    quantity: Math.max(1, Number(fd.get('quantity')) || 1),
    status: ITEM_STATUS[String(fd.get('status'))] ? String(fd.get('status')) : 'saglam',
    last_maintenance: cleanDate(fd.get('last_maintenance')), next_maintenance: cleanDate(fd.get('next_maintenance')), expiry_date: cleanDate(fd.get('expiry_date')),
    updated_at: new Date().toISOString(),
  };
  let iid = id;
  if (id) await sql`update inventory_items set ${sql(d)} where id = ${id}`;
  else iid = (await sql`insert into inventory_items ${sql(d)} returning id`)[0].id;
  await sql`insert into inventory_log (item_id, action, note, actor_id) values (${iid}, ${id ? 'guncelleme' : 'kayit'}, ${d.status}, ${u.id})`;
  await audit(id ? 'item.update' : 'item.create', 'item', iid, name);
  redirect(`/envanter/${iid}?ok=` + enc('Malzeme kaydedildi.'));
}

export async function assignItemAction(fd: FormData) {
  const u = await requirePerm('inventory.manage');
  const id = Number(fd.get('id'));
  const mid = Number(fd.get('member_id')) || null;
  const note = s(fd, 'note', 300);
  await sql`update inventory_items set assigned_to = ${mid}, assigned_at = ${mid ? today() : null}, updated_at = now() where id = ${id}`;
  await sql`insert into inventory_log (item_id, action, member_id, note, actor_id) values (${id}, ${mid ? 'zimmet' : 'iade'}, ${mid}, ${note}, ${u.id})`;
  await audit(mid ? 'item.assign' : 'item.return', 'item', id, String(mid ?? ''));
  redirect(`/envanter/${id}?ok=` + enc(mid ? 'Zimmetlendi.' : 'İade alındı.'));
}

export async function maintenanceAction(fd: FormData) {
  const u = await requirePerm('inventory.manage');
  const id = Number(fd.get('id'));
  const done = cleanDate(fd.get('done')) || today();
  await sql`update inventory_items set last_maintenance = ${done}, next_maintenance = ${cleanDate(fd.get('next'))}, status = case when status = 'bakimda' then 'saglam' else status end, updated_at = now() where id = ${id}`;
  await sql`insert into inventory_log (item_id, action, note, actor_id) values (${id}, 'bakim', ${s(fd, 'note', 300)}, ${u.id})`;
  redirect(`/envanter/${id}?ok=` + enc('Bakım kaydedildi.'));
}

export async function deleteItemAction(fd: FormData) {
  await requirePerm('inventory.manage');
  const id = Number(fd.get('id'));
  await sql`delete from inventory_items where id = ${id}`;
  await audit('item.delete', 'item', id);
  redirect('/envanter?ok=' + enc('Malzeme silindi.'));
}
