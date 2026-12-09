import { notFound } from 'next/navigation';
import { sql } from '@/lib/db';
import { BASE } from '@/lib/util';
import { SiteFooter } from '@/components/footer';
import { Submit } from '@/components/client';
import { installAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Kurulum' };

async function installed() {
  try {
    const [r] = await sql`select 1 from members where system_account limit 1`;
    return !!r;
  } catch {
    return false; // tablolar henüz yok
  }
}

export default async function InstallPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  if (await installed()) notFound();
  const { err } = await searchParams;
  const missing = ['DATABASE_URL', 'APP_KEY'].filter((k) => !process.env[k]);
  if (process.env.NODE_ENV === 'production' && !process.env.SUPABASE_URL) missing.push('SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY');
  return (
    <>
      <main className="auth-wrap">
        <div className="auth-card wide">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="auth-logo" src={`${BASE}/icons/logo-192.png`} alt="" width={96} height={96} />
          <h1>GÖNDAK Üye Paneli · Kurulum</h1>
          {err && <div className="alert alert-error">{err}</div>}
          {missing.length > 0 ? (
            <div className="alert alert-error">Vercel ortam değişkenleri eksik: <b>{missing.join(', ')}</b>. README'deki adımları izleyin, sonra yeniden dağıtın (Redeploy).</div>
          ) : (
            <form action={installAction} className="form">
              <p className="muted">Veritabanı tabloları oluşturulacak, varsayılan roller, eğitimler ve sözleşmeler eklenecek, ardından Sistem Yöneticisi hesabı açılacak. Bu sayfa kurulumdan sonra kapanır.</p>
              <fieldset><legend>Sistem Yöneticisi (admin) hesabı</legend>
                <label>Kullanıcı adı<input name="username" defaultValue="admin" required pattern="[a-z0-9._\-]{3,60}" /></label>
                <label>Şifre<input type="password" name="password" required minLength={8} autoComplete="new-password" /><small className="muted">En az 8 karakter, harf ve rakam.</small></label>
              </fieldset>
              <Submit className="btn btn-primary btn-block">Kur</Submit>
            </form>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
