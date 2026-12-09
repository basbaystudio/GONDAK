import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { dec } from '@/lib/crypto';
import { BASE, fmtDateTime, slugUsername } from '@/lib/util';
import { Card, PageHead, Hidden, Kv } from '@/components/ui';
import { Submit, CopyButton } from '@/components/client';
import { accountAction, inviteAction } from '../../actions';

export const metadata = { title: 'Giriş & Roller' };

export default async function AccountPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string; ok?: string; cred?: string }> }) {
  const u = await requireUser();
  if (!has(u, 'accounts.manage') && !has(u, 'roles.manage')) redirect('/');
  const id = Number((await params).id) || 0;
  const sp = await searchParams;
  const cred = sp.cred ? dec(sp.cred) : null;
  const [m] = await sql`select * from members where id = ${id}`;
  if (!m) notFound();
  const roles = await sql`select * from roles order by is_system desc, name`;
  const mine = new Set((await sql`select role_id from member_roles where member_id = ${id}`).map((r) => r.role_id));
  const host = (await headers()).get('host') ?? '';
  const loginUrl = `https://${host}${BASE}/`;
  return (
    <>
      <PageHead title={`${m.first_name} ${m.last_name} · Giriş & Roller`}><Link className="btn btn-ghost" href={`/uyeler/${id}`}>👤 Üye kartına dön</Link></PageHead>
      {sp.err && <div className="alert alert-error">{sp.err}</div>}
      {cred && (
        <Card title="Giriş bilgileri" className="credential">
          <p>Bu bilgileri üyeye iletin. Şifre yalnızca şimdi gösterilir; ilk girişte değiştirmesi istenecek.</p>
          <dl className="kvs">
            <Kv label="Adres">{loginUrl}</Kv>
            <Kv label="Kullanıcı adı"><code>{m.username}</code></Kv>
            <Kv label="Geçici şifre"><code className="big">{cred}</code></Kv>
          </dl>
          <CopyButton text={`GÖNDAK Üye Paneli\n${loginUrl}\nKullanıcı adı: ${m.username}\nŞifre: ${cred}`} />
        </Card>
      )}
      <div className="grid-2">
        {has(u, 'accounts.manage') && (
          <Card title="Giriş hesabı">
            {m.status === 'aktif' && (
              <div className="invite-card invite-pending card">
                <strong>En kolay yol: WhatsApp ile giriş linki</strong>
                <p className="small">Kullanıcı adı otomatik oluşur, üye linke dokunup kendi şifresini belirler.</p>
                <form action={inviteAction}><Hidden id={id} /><Submit className="btn btn-wa">Giriş linki hazırla</Submit></form>
              </div>
            )}
            <form action={accountAction} className="form">
              <Hidden id={id} action="account" />
              <label>Kullanıcı adı<input name="username" required defaultValue={m.username ?? slugUsername(m.first_name, m.last_name)} pattern="[a-z0-9._\-]{3,60}" autoCapitalize="none" /></label>
              <label className="check"><input type="checkbox" name="login_enabled" value="1" defaultChecked={m.username ? m.login_enabled : true} /> Panele giriş yapabilir</label>
              <p className="muted small">Son giriş: {fmtDateTime(m.last_login_at)}</p>
              <Submit>{m.username ? 'Kaydet' : 'Hesap oluştur'}</Submit>
            </form>
            {m.username && (
              <>
                <hr />
                <h3>Şifre sıfırla</h3>
                <form action={accountAction} className="form">
                  <Hidden id={id} action="reset" />
                  <label>Yeni şifre (boş bırakılırsa otomatik üretilir)<input type="text" name="password" autoComplete="off" minLength={8} /></label>
                  <Submit className="btn" confirm="Şifre sıfırlansın mı? Üyenin tüm oturumları kapanır.">Şifreyi sıfırla</Submit>
                </form>
              </>
            )}
          </Card>
        )}
        {has(u, 'roles.manage') && (
          <Card title="Roller">
            <p className="muted small">Rol atanmamış üyeler ana sayfa, takvim, duyurular, acil çağrılar ve kendi profillerini görür.</p>
            <form action={accountAction} className="form">
              <Hidden id={id} action="roles" />
              {roles.filter((r) => !r.is_system || u.isAdmin).map((r) => (
                <label key={r.id} className="check role-check"><input type="checkbox" name="roles" value={r.id} defaultChecked={mine.has(r.id)} />
                  <span><strong>{r.name}</strong><br /><span className="muted small">{r.description}</span></span></label>
              ))}
              <Submit>💾 Yetkileri kaydet</Submit>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
