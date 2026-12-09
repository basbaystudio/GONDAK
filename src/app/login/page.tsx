import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { BASE } from '@/lib/util';
import { SiteFooter } from '@/components/footer';
import { Submit } from '@/components/client';
import { loginAction } from './actions';

export const metadata = { title: 'Giriş' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  if (await currentUser()) redirect('/');
  const { err } = await searchParams;
  return (
    <>
      <main className="auth-wrap">
        <div className="auth-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="auth-logo" src={`${BASE}/icons/logo-192.png`} alt="GÖNDAK logosu" width={120} height={120} />
          <h1>GÖNDAK Üye Paneli</h1>
          <p className="muted">Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği</p>
          {err && <div className="alert alert-error">{err}</div>}
          <form action={loginAction} className="form">
            <label>Kullanıcı adı<input name="username" autoComplete="username" autoCapitalize="none" required /></label>
            <label>Şifre<input type="password" name="password" autoComplete="current-password" required /></label>
            <Submit className="btn btn-primary btn-block">Giriş yap</Submit>
          </form>
          <p className="muted small">Giriş bilgilerinizi Eğitim Birimi'nden alabilirsiniz.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
