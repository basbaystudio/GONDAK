import { requirePerm, has } from '@/lib/auth';
import { MemberForm } from '../form';
import { unitOptions } from '@/lib/units';
export const metadata = { title: 'Yeni Üye' };
export default async function NewMember({ searchParams }: { searchParams: Promise<{ err?: string; birim?: string }> }) {
  const u = await requirePerm('members.edit');
  const sp = await searchParams;
  return <MemberForm m={Number(sp.birim) ? { status: 'aktif', unit_id: Number(sp.birim) } : null} sens={has(u, 'members.sensitive')} err={sp.err} units={await unitOptions()} />;
}
