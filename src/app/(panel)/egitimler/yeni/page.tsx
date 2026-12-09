import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PageHead, Card } from '@/components/ui';
import { TrainingForm } from '../form';

export const metadata = { title: 'Yeni Eğitim ve Rozet' };

export default async function NewTrainingPage() {
  await requirePerm('trainings.manage');
  const cats = (await sql`select distinct category from trainings where category is not null order by category`).map((r) => r.category as string);
  return (
    <>
      <PageHead title="Yeni eğitim ve rozet" sub="Eğitimi oluşturduktan sonra bu eğitimi alan üyeleri toplu olarak işaretleyebilirsiniz">
        <Link className="btn btn-ghost" href="/egitimler">Eğitimler</Link>
      </PageHead>
      <Card><TrainingForm t={null} categories={cats} /></Card>
    </>
  );
}
