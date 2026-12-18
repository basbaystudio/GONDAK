import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PageHead } from '@/components/ui';
import { VehicleForm } from '../../form';

export const metadata = { title: 'Aracı düzenle' };

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm('vehicles.manage');
  const id = Number((await params).id) || 0;
  const [v] = await sql`select * from vehicles where id = ${id}`;
  if (!v) notFound();
  return (
    <>
      <PageHead title={`${v.plate} — düzenle`} sub="Bilgileri değiştirip en alttaki Kaydet düğmesine basın.">
        <Link className="btn btn-ghost" href={`/araclar/${id}`}>Vazgeç</Link>
      </PageHead>
      <VehicleForm v={v} />
    </>
  );
}
