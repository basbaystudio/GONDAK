import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PageHead, Badge } from '@/components/ui';

export const metadata = { title: 'Eğitimler ve Rozetler' };

export default async function TrainingsPage({ searchParams }: { searchParams: Promise<{ pasif?: string }> }) {
  await requirePerm('trainings.manage');
  const showPassive = (await searchParams).pasif === '1';
  const rows = await sql`select t.*, (select count(distinct member_id)::int from member_trainings mt join members m on m.id = mt.member_id
      where mt.training_id = t.id and m.status = 'aktif') as members
    from trainings t ${showPassive ? sql`` : sql`where t.is_active`} order by t.is_active desc, (t.badge_key is null), t.is_core desc, t.name`;
  const [{ passive }] = await sql`select count(*)::int as passive from trainings where not is_active`;
  const withBadge = rows.filter((r) => r.badge_key).length;
  return (
    <>
      <PageHead title="Eğitimler ve Rozetler" sub={`${rows.length} eğitim · ${withBadge} rozetli · rozetler üye kartında ve rehberde görünür`}>
        <Link className="btn btn-ghost" href="/egitimler/matris">Yeterlilik matrisi</Link>
        {passive > 0 && <Link className="btn btn-ghost" href={showPassive ? '/egitimler' : '/egitimler?pasif=1'}>{showPassive ? 'Pasifleri gizle' : `Pasifler (${passive})`}</Link>}
        <Link className="btn btn-primary" href="/egitimler/yeni">+ Yeni eğitim ve rozet</Link>
      </PageHead>
      <div className="tr-gallery">
        {rows.map((t) => (
          <Link key={t.id} href={`/egitimler/${t.id}`} className={`card tr-card ${t.is_active ? '' : 'muted'}`}>
            {t.badge_key ? <Badge t={t as any} size={104} /> : <span className="tr-nobadge">Rozet<br />yok</span>}
            <strong>{t.name}</strong>
            <span className="small muted">{[t.category, t.validity_months ? `${t.validity_months} ay geçerli` : 'Süresiz'].filter(Boolean).join(' · ')}</span>
            <span className="tags">
              {t.is_core && <span className="badge badge-yellow">Temel</span>}
              {!t.is_active && <span className="badge badge-gray">Pasif</span>}
              <span className="badge badge-dark">{t.members} üye</span>
            </span>
          </Link>
        ))}
        <Link href="/egitimler/yeni" className="card tr-card tr-add"><span className="tr-nobadge">+</span><strong>Yeni eğitim ve rozet ekle</strong></Link>
      </div>
    </>
  );
}
