'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { OP_KINDS } from '@/lib/util';

const enc = encodeURIComponent;
const dt = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(v ?? '')) ? String(v).replace('T', ' ') + ':00' : null);

export async function saveOperationAction(fd: FormData) {
  const u = await requirePerm('operations.manage');
  const id = Number(fd.get('id') || 0);
  const start = dt(fd.get('start_at'));
  const title = String(fd.get('title') ?? '').trim().slice(0, 200);
  if (!title || !start) redirect('/gorevler?err=' + enc('Başlık ve başlangıç zorunludur.'));
  const d = {
    title, start_at: start, end_at: dt(fd.get('end_at')),
    kind: OP_KINDS[String(fd.get('kind'))] ? String(fd.get('kind')) : 'operasyon',
    location: String(fd.get('location') ?? '').slice(0, 200) || null,
    report: String(fd.get('report') ?? '').slice(0, 10000) || null,
  };
  let oid = id;
  if (id) await sql`update operations set ${sql(d)} where id = ${id}`;
  else oid = (await sql`insert into operations ${sql({ ...d, created_by: u.id })} returning id`)[0].id;
  await audit(id ? 'operation.update' : 'operation.create', 'operation', oid, title);
  redirect(`/gorevler/${oid}?ok=` + enc('Görev kaydedildi.'));
}

export async function saveParticipantsAction(fd: FormData) {
  await requirePerm('operations.manage');
  const id = Number(fd.get('id'));
  const [op] = await sql`select start_at, end_at from operations where id = ${id}`;
  if (!op) redirect('/gorevler');
  const defHours = op.end_at ? Math.max(0, Math.round((Date.parse(op.end_at.replace(' ', 'T')) - Date.parse(op.start_at.replace(' ', 'T'))) / 360000) / 10) : null;
  const rows = fd.getAll('member').map(Number).filter(Boolean).map((mid) => {
    const h = String(fd.get(`hours_${mid}`) ?? '').replace(',', '.');
    return { operation_id: id, member_id: mid, task: String(fd.get(`task_${mid}`) ?? '').slice(0, 120) || null, hours: h !== '' && !isNaN(Number(h)) ? Math.min(999, Math.max(0, Number(h))) : defHours };
  });
  await sql.begin(async (tx) => {
    await tx`delete from operation_members where operation_id = ${id}`;
    if (rows.length) await tx`insert into operation_members ${tx(rows)}`;
  });
  await audit('operation.members', 'operation', id, `${rows.length} kişi`);
  redirect(`/gorevler/${id}?ok=` + enc('Katılımcılar kaydedildi.'));
}

export async function deleteOperationAction(fd: FormData) {
  await requirePerm('operations.manage');
  const id = Number(fd.get('id'));
  await sql`delete from operations where id = ${id}`;
  await audit('operation.delete', 'operation', id);
  redirect('/gorevler?ok=' + enc('Görev kaydı silindi.'));
}
