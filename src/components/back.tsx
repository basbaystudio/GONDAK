'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const KEY = 'gondak-nav';
const read = (): string[] => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (s: string[]) => sessionStorage.setItem(KEY, JSON.stringify(s.slice(-30)));
const pathOf = (u: string) => u.split('?')[0];
/** Bildirim parametreleri (ok, err, info) dönüşte tekrar gösterilmesin */
function current() {
  const q = new URLSearchParams(location.search);
  ['ok', 'err', 'info'].forEach((k) => q.delete(k));
  const s = q.toString();
  return location.pathname + (s ? '?' + s : '');
}
function parent(p: string) {
  const parts = p.split('/').filter(Boolean);
  parts.pop();
  return '/' + parts.join('/');
}

/** Her sayfada: uygulama içinde gelinen bir önceki sayfaya, yoksa üst sayfaya döner */
export function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = read();
    const here = current();
    const i = s.map(pathOf).lastIndexOf(pathname);
    if (i >= 0) { s.length = i; } // daha önce geçilen sayfaya dönüldü: aradakileri at (döngü ve silinmiş sayfa olmasın)
    s.push(here);
    write(s);
    setReady(true);
  }, [pathname]);

  if (pathname === '/') return null;
  if (!ready) return <div className="back-bar" />;
  return (
    <div className="back-bar">
      <button type="button" className="btn btn-sm btn-ghost back-btn" onClick={() => {
        const s = read();
        s.pop();
        const target = s.length ? s[s.length - 1] : parent(pathname);
        write(s);
        router.push(target);
      }}>← Geri</button>
    </div>
  );
}
