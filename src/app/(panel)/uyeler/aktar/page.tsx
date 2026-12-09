import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { BASE } from '@/lib/util';
import { PageHead, Card } from '@/components/ui';
import { ImportForm } from './form';

export const metadata = { title: "Excel'den Üye Aktar" };

export default async function ImportPage() {
  await requirePerm('members.import');
  return (
    <>
      <PageHead title="Excel'den Üye Aktar" sub="Mevcut üye listenizi tek seferde panele taşıyın">
        <Link className="btn btn-ghost" href="/uyeler">Üyeler</Link>
      </PageHead>
      <Card title="1. Şablonu indirin">
        <p>Şablondaki sütunlara üyelerinizi yazın. Kendi listeniz varsa başlıkları şablondakiyle aynı yapmanız yeterli (sütun sırası önemli değil).</p>
        <a className="btn" href={`${BASE}/api/sablon`}>Şablonu indir (.xlsx)</a>
        <p className="muted small">Sağlık bilgileri (ilaç, alerji) güvenlik nedeniyle Excel ile aktarılmaz. Giriş hesapları aktarımdan sonra üye kartından tanımlanır.</p>
      </Card>
      <ImportForm />
    </>
  );
}
