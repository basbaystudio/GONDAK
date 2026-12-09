import Link from 'next/link';
import { BASE } from '@/lib/util';
import { SiteFooter } from './footer';
import { logoutAction } from '@/lib/actions-common';

export function ClosedScreen({ message, loggedIn }: { message?: string; loggedIn?: boolean }) {
  return (
    <>
      <main className="auth-wrap">
        <div className="auth-card closed-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="auth-logo" src={`${BASE}/icons/logo-192.png`} alt="GÖNDAK logosu" width={120} height={120} />
          <h1>Panel geçici olarak kapalı</h1>
          <p>{message || 'Üye paneli bakım nedeniyle kısa bir süre için kullanıma kapatıldı. Lütfen daha sonra tekrar deneyin.'}</p>
          <p className="muted small">Acil durumlarda dernek yetkilileriyle telefonla iletişime geçin.</p>
          {loggedIn ? (
            <form action={logoutAction}><button className="btn btn-ghost">Çıkış yap</button></form>
          ) : (
            <Link className="btn btn-ghost" href="/login">Yönetici girişi</Link>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
