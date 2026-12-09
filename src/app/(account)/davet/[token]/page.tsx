import { findInvite } from '@/lib/invite';
import { ensureSchema } from '@/lib/migrate';
import { BASE } from '@/lib/util';
import { Submit } from '@/components/client';
import { acceptInviteAction } from './actions';

export const metadata = { title: 'Şifreni oluştur' };

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ err?: string }> }) {
  await ensureSchema();
  const { token } = await params;
  const { err } = await searchParams;
  const inv = await findInvite(token);
  return (
    <div className="auth-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="auth-logo" src={`${BASE}/icons/logo-192.png`} alt="GÖNDAK logosu" width={96} height={96} />
      {!inv ? (
        <>
          <h1>Bu link artık çalışmıyor</h1>
          <p>Link ya daha önce kullanılmış ya da süresi (7 gün) dolmuş.</p>
          <p className="muted">Derneğe yazıp <b>yeni bir link</b> isteyin. Şifrenizi zaten oluşturduysanız aşağıdan giriş yapabilirsiniz.</p>
          <a className="btn btn-primary btn-block btn-lg" href={`${BASE}/login`}>Giriş sayfasına git</a>
        </>
      ) : (
        <>
          <h1>Hoş geldin {inv.first_name} 👋</h1>
          <p>Son bir adım kaldı: kendine bir <b>şifre</b> belirle.</p>
          <div className="invite-user">
            <span className="muted small">Kullanıcı adın</span>
            <strong>{inv.username}</strong>
            <span className="muted small">Bunu bir yere not et, girişte lazım olacak.</span>
          </div>
          {err && <div className="alert alert-error">{err}</div>}
          <form action={acceptInviteAction} className="form">
            <input type="hidden" name="token" value={token} />
            <label>Şifre<input type="password" name="password" autoComplete="new-password" minLength={8} required /><small className="muted">En az 8 karakter. İçinde en az bir harf ve bir rakam olsun.</small></label>
            <label>Şifre (tekrar yaz)<input type="password" name="repeat" autoComplete="new-password" minLength={8} required /></label>
            <Submit className="btn btn-primary btn-block btn-lg">✅ Şifremi kaydet ve gir</Submit>
          </form>
        </>
      )}
    </div>
  );
}
