import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime } from '@/lib/util';
import { Card, PageHead, MemberLink } from '@/components/ui';
import { Submit } from '@/components/client';
import { sendNotificationAction } from './actions';

export const metadata = { title: 'Anlık Bildirim' };

export default async function NotifyPage() {
  await requirePerm('notify.send');
  const [roles, history, [st], missing, units] = await Promise.all([
    sql`select id, name from roles order by name`,
    sql`select n.*, m.first_name, m.last_name from notifications n left join members m on m.id = n.created_by order by n.created_at desc limit 30`,
    sql`select count(distinct member_id)::int as members, count(*)::int as devices from push_subscriptions`,
    sql`select id, first_name, last_name from members m where status = 'aktif' and not system_account and login_enabled
         and not exists (select 1 from push_subscriptions p where p.member_id = m.id) order by first_name`,
    sql`select id, name from units where is_active order by sort, name`,
  ]);
  return (
    <>
      <PageHead title="Telefona Bildirim Gönder" sub={`Yazdığınız mesaj üyelerin telefonuna bildirim olarak düşer. ${st.members} üye bildirimleri açmış.`} />
      <div className="grid-2">
        <Card title="Bildirim gönder">
          <form action={sendNotificationAction} className="form">
            <label>Başlık *<input name="title" required maxLength={120} placeholder="Örn. Bu akşam toplantı 19:00" /></label>
            <label>Mesaj *<textarea name="body" required maxLength={500} rows={3} /></label>
            <label>Hedef<select name="target" defaultValue="active">
              <option value="active">Aktif üyeler</option><option value="operational">Operasyonel üyeler</option><option value="all">Tüm hesaplar</option><option value="unit">Belirli bir birim…</option><option value="role">Belirli bir rol…</option>
            </select></label>
            <label>Birim (hedef “birim” ise)<select name="unit_id">{units.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>Rol (hedef “rol” ise)<select name="role_id">{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
            <label>Tıklayınca açılacak sayfa<select name="link" defaultValue="/">
              <option value="/">Ana sayfa</option><option value="/takvim">Etkinlik takvimi</option><option value="/duyurular">Duyurular</option><option value="/acil">Acil çağrılar</option>
            </select></label>
            <label className="check"><input type="checkbox" name="urgent" value="1" /> Acil (ekranda kalır, titreşir)</label>
            <Submit confirm="Bildirim gönderilsin mi?">📤 Gönder</Submit>
          </form>
        </Card>
        <Card title="Bildirimi kapalı aktif üyeler" count={missing.length}>
          <p className="muted small">Bu üyeler uygulamayı ana ekrana ekleyip bildirime izin vermedi. Hatırlatabilirsiniz.</p>
          <div className="tags">{missing.map((m) => <span key={m.id} className="chip"><MemberLink m={m as any} /></span>)}</div>
          {!missing.length && <p className="muted">Herkes bildirim alıyor. 👍</p>}
        </Card>
      </div>
      <Card title="Gönderim geçmişi">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Tarih</th><th>Başlık</th><th>Hedef</th><th>Ulaşan</th><th>Gönderen</th></tr></thead>
          <tbody>{history.map((n) => (
            <tr key={n.id}><td className="nowrap">{fmtDateTime(n.created_at)}</td><td><b>{n.title}</b><br /><span className="muted small">{n.body}</span></td>
              <td>{n.target}</td><td>{n.sent_ok}/{n.recipients}{n.sent_fail ? <span className="muted small"> ({n.sent_fail} hata)</span> : null}</td><td>{n.first_name ? `${n.first_name} ${n.last_name}` : 'Sistem'}</td></tr>
          ))}</tbody>
        </table></div>
        {!history.length && <p className="muted">Henüz bildirim gönderilmedi.</p>}
      </Card>
    </>
  );
}
