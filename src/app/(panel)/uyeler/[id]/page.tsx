import { MemberView } from './view';
export const metadata = { title: 'Üye' };
export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ davet?: string }> }) {
  const { id } = await params;
  const { davet } = await searchParams;
  return <MemberView id={Number(id) || 0} davet={davet} />;
}
