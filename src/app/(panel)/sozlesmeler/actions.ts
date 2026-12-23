'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';

export async function saveAgreementAction(fd: FormData) {
  await requirePerm('documents.manage');
  const id = Number(fd.get('id') || 0);
  const d = {
    title: String(fd.get('title') ?? '').trim().slice(0, 200),
    kind: fd.get('kind') === 'feragatname' ? 'feragatname' : fd.get('kind') === 'kvkk' ? 'kvkk' : 'sozlesme',
    version: String(fd.get('version') ?? '').slice(0, 20) || null,
    description: String(fd.get('description') ?? '').slice(0, 2000) || null,
    body: String(fd.get('body') ?? '').replace(/\r\n/g, '\n').trim().slice(0, 60000) || null,
    is_required: !!fd.get('is_required'),
    is_active: id ? !!fd.get('is_active') : true,
  };
  if (!d.title) redirect('/sozlesmeler?err=' + encodeURIComponent('Başlık zorunludur.'));
  if (id) await sql`update agreements set ${sql(d)} where id = ${id}`;
  else await sql`insert into agreements ${sql(d)}`;
  await audit(id ? 'agreement.update' : 'agreement.create', 'agreement', id || null, d.title);
  redirect('/sozlesmeler?ok=' + encodeURIComponent('Kaydedildi.'));
}
