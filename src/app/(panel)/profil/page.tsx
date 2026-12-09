import { requireUser } from '@/lib/auth';
import { MemberView } from '../uyeler/[id]/view';

export const metadata = { title: 'Profilim' };

export default async function ProfilePage() {
  const u = await requireUser();
  return <MemberView id={u.id} self />;
}
