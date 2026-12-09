import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { Submit } from '@/components/client';
import { changePasswordAction } from './actions';

export const metadata = { title: 'Şifre Değiştir' };

export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const u = await requireUser();
  const { err } = await searchParams;
  return (
    <div className="auth-card wide">
      <h1>Şifre Değiştir</h1>
      {u.must_change_password && <div className="alert alert-info">Güvenliğiniz için ilk girişte şifrenizi değiştirmeniz gerekiyor.</div>}
      {err && <div className="alert alert-error">{err}</div>}
      <form action={changePasswordAction} className="form">
        <label>Mevcut şifre<input type="password" name="current" autoComplete="current-password" required /></label>
        <label>Yeni şifre<input type="password" name="new" autoComplete="new-password" minLength={8} required /><small className="muted">En az 8 karakter, harf ve rakam içermeli.</small></label>
        <label>Yeni şifre (tekrar)<input type="password" name="repeat" autoComplete="new-password" required /></label>
        <Submit>Kaydet</Submit>
        {!u.must_change_password && <Link className="btn btn-ghost" href="/profil">Vazgeç</Link>}
      </form>
    </div>
  );
}
