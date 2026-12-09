import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead, Hidden, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveTrainingAction, deleteTrainingAction } from './actions';

export const metadata = { title: 'Eğitim Kataloğu' };

export default async function TrainingsPage({ searchParams }: { searchParams: Promise<{ duzenle?: string }> }) {
  await requirePerm('trainings.manage');
  const edit = Number((await searchParams).duzenle) || 0;
  const rows = await sql`select t.*, (select count(distinct member_id)::int from member_trainings mt where mt.training_id = t.id) as members
    from trainings t order by t.is_active desc, t.is_core desc, t.name`;
  const e = rows.find((r) => r.id === edit);
  return (
    <>
      <PageHead title="Eğitim Kataloğu" sub="Temel eğitimler yeterlilik matrisinde ve operasyonel uygunlukta kullanılır">
        <Link className="btn" href="/egitimler/matris">Yeterlilik matrisi</Link>
      </PageHead>
      <div className="grid-2">
        <Card title="Eğitimler" count={rows.length}>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Eğitim</th><th>Geçerlilik</th><th>Üye</th><th /></tr></thead>
            <tbody>{rows.map((t) => (
              <tr key={t.id} className={t.is_active ? '' : 'muted'}>
                <td>{t.badge_key && <Badge t={t} />} <b>{t.name}</b> {t.is_core && <span className="badge badge-warn">Temel</span>} {!t.is_active && <span className="badge">Pasif</span>}<br /><span className="muted small">{t.category}</span></td>
                <td>{t.validity_months ? `${t.validity_months} ay` : 'Süresiz'}</td>
                <td>{t.members}</td>
                <td className="nowrap"><Link className="btn btn-sm btn-ghost" href={`/egitimler?duzenle=${t.id}`}>Düzenle</Link>
                  <form action={deleteTrainingAction} className="inline"><Hidden id={t.id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Eğitim silinsin mi?">Sil</Submit></form></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
        <Card title={e ? 'Eğitimi düzenle' : 'Yeni eğitim'}>
          <form action={saveTrainingAction} className="form" key={edit}>
            <Hidden id={e?.id ?? 0} />
            <label>Eğitim adı *<input name="name" required maxLength={150} defaultValue={e?.name ?? ''} /></label>
            <label>Kategori<input name="category" maxLength={80} defaultValue={e?.category ?? ''} placeholder="Örn. Temel, Teknik, Sağlık" /></label>
            <label>Geçerlilik süresi (ay, boş = süresiz)<input type="number" min={1} name="validity_months" defaultValue={e?.validity_months ?? ''} /></label>
            <label>Açıklama<textarea name="description" rows={2} defaultValue={e?.description ?? ''} /></label>
            <label>Rozet görseli (PNG/SVG, şeffaf arka plan önerilir)<input type="file" name="badge" accept="image/png,image/webp,image/jpeg,image/svg+xml" /></label>
            {e?.badge_key && <label className="check"><Badge t={e} /> <input type="checkbox" name="badge_remove" value="1" /> Rozeti kaldır</label>}
            <label className="check"><input type="checkbox" name="is_core" value="1" defaultChecked={!!e?.is_core} /> Temel eğitim (her operasyonel üyede olmalı)</label>
            {e && <label className="check"><input type="checkbox" name="is_active" value="1" defaultChecked={!!e.is_active} /> Aktif</label>}
            <div className="actions"><Submit>Kaydet</Submit>{e && <Link className="btn btn-ghost" href="/egitimler">Vazgeç</Link>}</div>
          </form>
        </Card>
      </div>
    </>
  );
}
