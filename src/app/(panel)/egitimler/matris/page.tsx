import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { daysUntil, WARN_DAYS, fmtDate } from '@/lib/util';
import { PageHead, Card, Badge } from '@/components/ui';
import { PrintButton } from '@/components/client';

export const metadata = { title: 'Yeterlilik Matrisi' };

export default async function MatrixPage({ searchParams }: { searchParams: Promise<{ kim?: string; temel?: string }> }) {
  await requirePerm('members.view', 'trainings.manage');
  const sp = await searchParams;
  const onlyOp = sp.kim !== 'tum';
  const coreOnly = sp.temel === '1';
  const [members, trainings, recs] = await Promise.all([
    sql`select id, first_name, last_name, is_operational from members where status = 'aktif' and not system_account ${onlyOp ? sql`and is_operational` : sql``} order by first_name, last_name`,
    sql`select id, name, is_core, badge_key from trainings where is_active ${coreOnly ? sql`and is_core` : sql``} order by is_core desc, name`,
    sql`select distinct on (member_id, training_id) member_id, training_id, completed_date, expiry_date from member_trainings order by member_id, training_id, expiry_date desc nulls first`,
  ]);
  const map = new Map(recs.map((r) => [`${r.member_id}:${r.training_id}`, r]));
  const cell = (mid: number, tid: number) => {
    const r = map.get(`${mid}:${tid}`);
    if (!r) return { cls: 'mx-none', txt: '' };
    const d = daysUntil(r.expiry_date);
    if (d === null) return { cls: 'mx-ok', txt: '✓', title: `Tamamlandı ${fmtDate(r.completed_date)}` };
    if (d < 0) return { cls: 'mx-exp', txt: '!', title: `Süresi doldu ${fmtDate(r.expiry_date)}` };
    return { cls: d <= WARN_DAYS ? 'mx-warn' : 'mx-ok', txt: d <= WARN_DAYS ? `${d}g` : '✓', title: `Geçerli: ${fmtDate(r.expiry_date)}` };
  };
  const core = trainings.filter((t) => t.is_core);
  const q = (k: Record<string, string | undefined>) => '/egitimler/matris?' + new URLSearchParams(Object.entries({ kim: sp.kim, temel: sp.temel, ...k }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <PageHead title="Kimde Hangi Eğitim Var?" sub="Satırlar üyeler, sütunlar eğitimler. Yeşil: geçerli · Sarı: süresi yaklaşıyor · Kırmızı: süresi dolmuş."><PrintButton /></PageHead>
      <Card>
        <div className="filters no-print">
          <div className="tabs">
            <Link className={`tab ${onlyOp ? 'active' : ''}`} href={q({ kim: undefined })}>Operasyonel üyeler</Link>
            <Link className={`tab ${!onlyOp ? 'active' : ''}`} href={q({ kim: 'tum' })}>Tüm aktif üyeler</Link>
          </div>
          <div className="tabs">
            <Link className={`tab ${!coreOnly ? 'active' : ''}`} href={q({ temel: undefined })}>Tüm eğitimler</Link>
            <Link className={`tab ${coreOnly ? 'active' : ''}`} href={q({ temel: '1' })}>Yalnızca temel</Link>
          </div>
          <span className="mx-legend"><i className="mx-ok" />Geçerli <i className="mx-warn" />{WARN_DAYS} gün içinde bitiyor <i className="mx-exp" />Süresi dolmuş <i className="mx-none" />Yok</span>
        </div>
        <div className="table-wrap matrix-wrap"><table className="matrix">
          <thead><tr><th className="mx-name">Üye</th>{core.length > 0 && <th title="Temel eğitimlerin tamamı geçerli mi">Temel</th>}
            {trainings.map((t) => <th key={t.id} className={t.is_core ? 'mx-core' : ''}><span>{t.badge_key ? <Badge t={t as any} size={22} /> : null}{t.name}</span></th>)}</tr></thead>
          <tbody>{members.map((m) => {
            const coreOk = core.every((t) => ['mx-ok', 'mx-warn'].includes(cell(m.id, t.id).cls));
            return (
              <tr key={m.id}>
                <td className="mx-name"><Link href={`/uyeler/${m.id}`}>{m.first_name} {m.last_name}</Link></td>
                {core.length > 0 && <td className={coreOk ? 'mx-ok' : 'mx-exp'}>{coreOk ? '✓' : '✗'}</td>}
                {trainings.map((t) => { const c = cell(m.id, t.id); return <td key={t.id} className={c.cls} title={c.title}>{c.txt}</td>; })}
              </tr>
            );
          })}</tbody>
        </table></div>
        {!members.length && <p className="muted">Gösterilecek üye yok.</p>}
      </Card>
    </>
  );
}
