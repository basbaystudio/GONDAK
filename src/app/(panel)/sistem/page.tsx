import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getAppState, getSetting } from '@/lib/settings';
import { listBackups } from '@/lib/backup';
import { BASE, fmtDateTime, humanSize } from '@/lib/util';
import { Card, PageHead, Hidden, Kv } from '@/components/ui';
import { Submit } from '@/components/client';
import { toggleAppAction, backupNowAction } from './actions';

export const metadata = { title: 'Sistem' };

export default async function SystemPage() {
  const u = await requireUser();
  if (!u.isAdmin) redirect('/?err=' + encodeURIComponent('Bu sayfa yalnızca sistem yöneticisi içindir.'));
  const [state, backups, lastCron, [c]] = await Promise.all([
    getAppState(), listBackups(), getSetting<{ at?: string; summary?: string }>('last_cron', {}),
    sql`select (select count(*)::int from members where not system_account) as members, (select count(*)::int from documents) as docs,
      (select coalesce(sum(size), 0)::bigint from documents) as doc_bytes, (select count(*)::int from push_subscriptions) as subs,
      (select pg_database_size(current_database()))::bigint as db_bytes`,
  ]);
  return (
    <>
      <PageHead title="Sistem" sub="Yalnızca sistem yöneticisi görür" />
      <div className="grid-2">
        <Card title="Uygulama durumu" actions={<span className={`badge ${state.enabled ? 'badge-green' : 'badge-red'}`}>{state.enabled ? 'AÇIK' : 'KAPALI'}</span>}>
          <p className="muted small">Kapalıyken üyeler giriş yapsa bile panel yerine bilgilendirme ekranı görür. Sistem yöneticisi her zaman girebilir.</p>
          {state.changed_at && <p className="small">Son değişiklik: {fmtDateTime(state.changed_at)} · {state.changed_by}</p>}
          <form action={toggleAppAction} className="form">
            <Hidden enabled={state.enabled ? '0' : '1'} />
            {state.enabled && <label>Üyelere gösterilecek mesaj<input name="message" maxLength={300} placeholder="Örn. Bakım çalışması, kısa süre sonra açılacak." /></label>}
            <Submit className={state.enabled ? 'btn btn-danger' : 'btn btn-primary'} confirm={state.enabled ? 'Uygulama tüm üyeler için kapatılsın mı?' : undefined}>{state.enabled ? 'Uygulamayı kapat' : 'Uygulamayı aç'}</Submit>
          </form>
          <p className="muted small">Dışarıdan kontrol: <code>{BASE}/api/control</code> (Authorization: Bearer CONTROL_TOKEN; <code>?action=status|enable|disable</code>).</p>
        </Card>
        <Card title="Özet">
          <dl className="kv">
            <Kv label="Üye">{c.members}</Kv>
            <Kv label="Belge">{c.docs} ({humanSize(Number(c.doc_bytes))})</Kv>
            <Kv label="Veritabanı boyutu">{humanSize(Number(c.db_bytes))} <span className="muted small">/ ücretsiz plan 500 MB</span></Kv>
            <Kv label="Bildirim açık cihaz">{c.subs}</Kv>
            <Kv label="Son günlük görev">{lastCron.at ? `${fmtDateTime(lastCron.at)} · ${lastCron.summary ?? ''}` : 'Henüz çalışmadı'}</Kv>
          </dl>
        </Card>
      </div>
      <Card title="Yedekler" actions={<form action={backupNowAction}><Submit className="btn btn-sm btn-primary">Şimdi yedek al</Submit></form>}>
        <p className="muted small">Her ayın 1'inde otomatik yedek alınır, son 12 yedek saklanır. Yedek tüm veritabanını içerir; TC ve sağlık bilgileri yedekte de şifrelidir (APP_KEY olmadan okunamaz). Belgeler ayrıca dosya deposunda durur.</p>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Dosya</th><th>Tarih</th><th>Boyut</th><th /></tr></thead>
          <tbody>{backups.map((b) => (
            <tr key={b.name}><td><code>{b.name}</code></td><td>{b.created_at ? fmtDateTime(b.created_at) : ''}</td><td>{humanSize(b.size)}</td>
              <td><a className="btn btn-sm" href={`${BASE}/api/yedek/${encodeURIComponent(b.name)}`}>⬇️ İndir</a></td></tr>
          ))}</tbody>
        </table></div>
        {!backups.length && <p className="muted">Henüz yedek yok.</p>}
      </Card>
    </>
  );
}
