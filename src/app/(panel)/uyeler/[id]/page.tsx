import { MemberView } from './view';
export const metadata = { title: 'Üye' };
export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MemberView id={Number(id) || 0} />;
}
