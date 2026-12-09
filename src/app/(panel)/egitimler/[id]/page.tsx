import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { BASE, fmtDate, today } from '@/lib/util';
import { PageHead, Card, Hidden, ExpiryBadge, BadgeTile } from '@/components/ui';
import { Submit, RowFilter } from '@/components/client';
import { TrainingForm } from '../form';
import { bulkAssignTrainingAction, deleteTrainingAction } from '../actions';

export const metadata = { title: 'Eğitim' };

export default async function TrainingPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm('trainings.manage');
  const id = Number((await params).id) || 0;
  const [t] = await sql`select * from trainings where id = ${id}`;
  if (!t) notFound();
  const [cats, holders, members] = await Promise.all([
    sql`select distinct category from trainings where category is not null order by category`,
    sql`select distinct on (m.id) m.id, m.first_name, m.last_name, mt.completed_date, mt.expiry_date from member_trainings mt join members m on m.id = mt.member_id
      where mt.training_id = ${id} order by m.id, mt.completed_date desc nulls last`,
    sql`select m.id, m.first_name, m.last_name, un.name as unit_name from members m left join units un on un.id = m.unit_id
      where m.status = 'aktif' and not m.system_account order by m.first_name, m.last_name`,
  ]);
  const has = new Set(holders.map((h) => h.id));
  const badgeUrl = t.badge_key ? (t.badge_key.startsWith('rozetler/') ? `${BASE}/${t.badge_key}` : `${BASE}/api/rozet/${t.id}?v=${t.badge_key.slice(-12, -4)}`) : null;
  return (
    <>
      <PageHead title={t.name} sub={`${holders.length} üyede kayıtlı${t.is_active ? '' : ' · Pasif'}`}>
        <Link className="btn btn-ghost" href="/egitimler">Tüm eğitimler</Link>
      </PageHead>
      <div className="grid-2">
        <Card title="✏️ Düzenle: ad, rozet ve ayarlar" id="duzenle">
          <TrainingForm t={{ ...t, badge_url: badgeUrl } as any} categories={cats.map((c) => c.category)} />
          <div className="danger-zone">
            <strong>Kaldır</strong>
            <p className="small muted">Pasife alınca eğitim listelerden kalkar, üyelerdeki kayıtlar korunur. Silince eğitim, rozeti{holders.length ? ` ve ${holders.length} üyedeki kaydı` : ''} kalıcı olarak gider.</p>
            <div className="actions">
              {t.is_active && <form action={deleteTrainingAction}><Hidden id={id} /><input type="hidden" name="mode" value="pasif" /><Submit className="btn btn-sm btn-ghost">Pasife al</Submit></form>}
              <form action={deleteTrainingAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm={holders.length ? `"${t.name}" ${holders.length} üyede kayıtlı. Silinirse bu kayıtlar da kalıcı olarak silinir ve geri alınamaz. Emin misiniz?` : `"${t.name}" silinsin mi?`}>🗑 Eğitimi sil</Submit></form>
            </div>
          </div>
        </Card>
        <div>
          {t.badge_key && (
            <Card title="Üye kartında böyle görünür">
              <div className="badge-row badge-tiles"><BadgeTile t={t as any} size={64} /></div>
            </Card>
          )}
          <Card title="Bu eğitimi alan üyeler" count={holders.length}>
            {!holders.length && <p className="muted">Henüz kayıt yok.</p>}
            <ul className="plain-list">{holders.map((h) => (
              <li key={h.id}><Link href={`/uyeler/${h.id}`}>{h.first_name} {h.last_name}</Link> <span className="muted small">{fmtDate(h.completed_date)}</span> {h.expiry_date && <ExpiryBadge d={h.expiry_date} />}</li>
            ))}</ul>
          </Card>
        </div>
      </div>
      {t.is_active && (
        <Card title="Üyelere toplu işle" id="toplu" actions={<span className="muted small">Eğitimi tamamlayan üyeleri işaretleyin</span>}>
          <form action={bulkAssignTrainingAction} className="form">
            <Hidden id={id} />
            <div className="form-grid">
              <label>Eğitim tarihi *<input type="date" name="completed_date" required defaultValue={today()} /></label>
              <label>Veren kurum<input name="provider" maxLength={150} placeholder="AFAD, Kızılay, GÖNDAK…" /></label>
            </div>
            <div className="filters"><RowFilter selector=".bulk-row" placeholder="Üye ara" /></div>
            <div className="check-grid">
              {members.map((m) => (
                <label key={m.id} className="check bulk-row" data-name={`${m.first_name} ${m.last_name} ${m.unit_name ?? ''}`.toLocaleLowerCase('tr')}>
                  <input type="checkbox" name="member" value={m.id} />
                  <span>{m.first_name} {m.last_name}{m.unit_name && <span className="muted small"> · {m.unit_name}</span>}{has.has(m.id) && <span className="badge badge-green"> var</span>}</span>
                </label>
              ))}
            </div>
            <Submit>✅ Seçtiğim üyelere ekle</Submit>
          </form>
        </Card>
      )}
    </>
  );
}
