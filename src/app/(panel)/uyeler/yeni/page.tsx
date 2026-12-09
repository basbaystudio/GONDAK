import { requirePerm, has } from '@/lib/auth';
import { MemberForm } from '../form';
export const metadata = { title: 'Yeni Üye' };
export default async function NewMember({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const u = await requirePerm('members.edit');
  return <MemberForm m={null} sens={has(u, 'members.sensitive')} err={(await searchParams).err} />;
}
