import { notFound } from 'next/navigation';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { dec } from '@/lib/crypto';
import { MemberForm } from '../../form';
import { unitOptions } from '@/lib/units';
export const metadata = { title: 'Üye Düzenle' };
export default async function EditMember({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  const u = await requirePerm('members.edit');
  const [m] = await sql`select * from members where id = ${Number((await params).id) || 0}`;
  if (!m || m.system_account) notFound();
  const sens = has(u, 'members.sensitive');
  const data = sens ? { ...m, tc: dec(m.tc_enc), medications: dec(m.medications_enc), allergies: dec(m.allergies_enc), health_notes: dec(m.health_notes_enc) } : m;
  return <MemberForm m={data} sens={sens} err={(await searchParams).err} units={await unitOptions(m.unit_id)} />;
}
