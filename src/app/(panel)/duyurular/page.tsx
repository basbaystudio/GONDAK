import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime, fmtDate } from '@/lib/util';
import { Card, PageHead, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveAnnouncementAction, ackAction, deleteAnnouncementAction } from './actions';

export const metadata = { title: 'Duyurular' };

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ duzenle?: string; eski?: string; okuyan?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const manage = has(u, 'announcements.manage');
  const showOld = sp.eski === '1' && manage;
  const [{ active }] = await sql`select count(*)::int as active from members where status = 'aktif' and not system_account`;
  const rows = await sql`select a.*, m.first_name, m.last_name,
      exists (select 1 from announcement_reads r where r.announcement_id = a.id and r.member_id = ${u.id}) as read,
      (select count(*)::int from announcement_reads r join members x on x.id = r.member_id where r.announcement_id = a.id and x.status = 'aktif' and not x.system_account) as reads
    from announcements a left join members m on m.id = a.created_by
    where ${showOld ? sql`true` : sql`(a.expires_at is null or a.expires_at >= current_date)`}
    order by a.pinned desc, a.created_at desc limit 60`;
  // Okumayanlar listesi (yönetici, seçili duyuru)
  const who = manage && sp.okuyan ? await sql`select m.id, m.first_name, m.last_name, r.read_at from members m
      left join announcement_reads r on r.member_id = m.id and r.announcement_id = ${Number(sp.okuyan)}
      where m.status = 'aktif' and not m.system_account order by r.read_at nulls first, m.first_name` : null;
  const e = manage && sp.duzenle ? rows.find((r) => r.id === Number(sp.duzenle)) : null;
  // Okunmamış (onay istemeyen) duyuruları bu sayfa görüntülenince okundu say
  await sql`insert into announcement_reads (announcement_id, member_id)
    select a.id, ${u.id} from announcements a where not a.requires_ack and (a.expires_at is null or a.expires_at >= current_date) on conflict do nothing`;

  return (
    <>
      <PageHead title="Duyurular" sub="Dernekten herkese yapılan duyurular. Okuduktan sonra 'Okudum' butonuna basın.">
        {manage && <Link className="btn btn-ghost" href={showOld ? '/duyurular' : '/duyurular?eski=1'}>{showOld ? 'Güncel duyurular' : 'Süresi geçenler dahil'}</Link>}
      </PageHead>
      {manage && (
        <Card title={e ? 'Duyuruyu düzenle' : 'Yeni duyuru'} id="ann-form">
          <form action={saveAnnouncementAction} className="form form-grid" key={e?.id ?? 0}>
            <Hidden id={e?.id ?? 0} />
            <label className="span-2">Başlık *<input name="title" required maxLength={200} defaultValue={e?.title ?? ''} /></label>
            <label className="span-2">Metin *<textarea name="body" required rows={4} maxLength={10000} defaultValue={e?.body ?? ''} /></label>
            <label>Yayından kalkış tarihi (isteğe bağlı)<input type="date" name="expires_at" defaultValue={e?.expires_at ?? ''} /></label>
            <div>
              <label className="check"><input type="checkbox" name="pinned" value="1" defaultChecked={!!e?.pinned} /> Başa sabitle</label>
              <label className="check"><input type="checkbox" name="requires_ack" value="1" defaultChecked={!!e?.requires_ack} /> Üyeler “Okudum” onayı versin</label>
              {!e && has(u, 'notify.send') && <label className="check"><input type="checkbox" name="notify" value="1" defaultChecked /> Anlık bildirim gönder</label>}
            </div>
            <div className="actions"><Submit>{e ? 'Kaydet' : 'Yayınla'}</Submit>{e && <Link className="btn btn-ghost" href="/duyurular">Vazgeç</Link>}</div>
          </form>
        </Card>
      )}
      {who && (
        <Card title="Okuma durumu" actions={<Link className="btn btn-sm btn-ghost" href="/duyurular">Kapat</Link>}>
          <div className="tags">{who.map((m) => <span key={m.id} className={`chip ${m.read_at ? 'chip-ok' : 'chip-no'}`} title={m.read_at ? fmtDateTime(m.read_at) : 'Okumadı'}>{m.read_at ? '✓' : '✗'} {m.first_name} {m.last_name}</span>)}</div>
        </Card>
      )}
      {!rows.length && <Card><p className="muted">Yayında duyuru yok.</p></Card>}
      {rows.map((a) => (
        <article key={a.id} id={`d${a.id}`} className={`card ann ${a.pinned ? 'pinned' : ''} ${!a.read ? 'unread' : ''}`}>
          <header className="ann-head">
            <h2>{a.pinned && '📌 '}{a.title}</h2>
            <span className="muted small">{fmtDateTime(a.created_at)} · {a.first_name} {a.last_name}{a.expires_at ? ` · ${fmtDate(a.expires_at)} tarihine kadar` : ''}</span>
          </header>
          <p className="ann-body">{a.body}</p>
          <footer className="ann-foot">
            {a.requires_ack && (a.read ? <span className="badge badge-green">✓ Okudum</span> : <form action={ackAction}><Hidden id={a.id} /><Submit className="btn btn-primary btn-sm">Okudum, anladım</Submit></form>)}
            {manage && <>
              <Link className="btn btn-sm btn-ghost" href={`/duyurular?okuyan=${a.id}`}>{a.reads}/{active} okudu</Link>
              <Link className="btn btn-sm btn-ghost" href={`/duyurular?duzenle=${a.id}#ann-form`}>✏️ Düzenle</Link>
              <form action={deleteAnnouncementAction}><Hidden id={a.id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Duyuru silinsin mi?">🗑 Sil</Submit></form>
            </>}
          </footer>
        </article>
      ))}
    </>
  );
}
