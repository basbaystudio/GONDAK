'use client';
import { useEffect, useState } from 'react';

const DRAFT = 'gondak-draft';
const LAST = 'gondak-reload-at';

let snapshot: { path: string; values: [string, string][] } | null = null;
let notify: ((m: string) => void) | null = null;

function snap(form: HTMLFormElement) {
  const values: [string, string][] = [];
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name || el.type === 'file' || el.type === 'hidden' || el.type === 'password' || el.name.startsWith('$')) continue;
    if (el.type === 'checkbox' || el.type === 'radio') values.push([el.name, el.checked ? el.value || 'on' : '\u0000off']);
    else values.push([el.name, el.value]);
  }
  snapshot = { path: location.pathname, values };
}

/** Eski sürüm hatasıysa yazılanları saklayıp sayfayı yeniler; değilse false döner */
export function recoverFromStale(m: string): boolean {
  if (!isStale(m)) return false;
  if (Date.now() - Number(sessionStorage.getItem(LAST) || 0) < 15000) return false;
  sessionStorage.setItem(LAST, String(Date.now()));
  if (snapshot) sessionStorage.setItem(DRAFT, JSON.stringify(snapshot));
  notify?.('Uygulama güncellendi. Sayfa yenileniyor, yazdıklarınız kaybolmayacak…');
  setTimeout(() => location.reload(), 1200);
  return true;
}

/** Bu hatalar "sayfa eski sürümden açık kaldı" demek: yenileyince düzelir */
export function isStale(msg: string) {
  return /Server Action|failed-to-find-server-action|UnrecognizedActionError|ChunkLoadError|Loading chunk|dynamically imported module|unexpected response was received from the server/i.test(msg);
}

/**
 * Yeni sürüm yayınlandığında açık kalan sayfada "Kaydet" çalışmaz.
 * Bu bileşen o hatayı yakalar, yazılanları saklar, sayfayı yeniler ve yazılanları geri doldurur.
 */
export function UpdateGuard() {
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    notify = setMsg;
    const onSubmit = (e: Event) => snap(e.target as HTMLFormElement);
    document.addEventListener('submit', onSubmit, true);
    const handle = (m: string) => { recoverFromStale(m); };
    const onErr = (e: ErrorEvent) => handle(String(e.message || e.error));
    const onRej = (e: PromiseRejectionEvent) => handle(String(e.reason?.message || e.reason));
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);

    // Yenileme sonrası: yazılanları geri doldur
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null');
      if (d && d.path === location.pathname) {
        sessionStorage.removeItem(DRAFT);
        setTimeout(() => {
          for (const [name, val] of d.values as [string, string][]) {
            for (const el of Array.from(document.getElementsByName(name)) as HTMLInputElement[]) {
              if (el.type === 'checkbox' || el.type === 'radio') el.checked = val !== '\u0000off' && (el.value === val || val === 'on');
              else el.value = val;
            }
          }
          setMsg('Yazdıklarınız geri yüklendi. Kontrol edip tekrar "Kaydet"e basın.');
        }, 300);
      }
    } catch {}

    return () => {
      notify = null;
      document.removeEventListener('submit', onSubmit, true);
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
    };
  }, []);

  if (!msg) return null;
  return (
    <div className="update-toast" role="status" onClick={() => setMsg(null)}>
      {msg}
    </div>
  );
}
