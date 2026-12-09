'use client';
import { useEffect, useState } from 'react';

type Os = 'ios' | 'android';
const KEY = 'gondak-install-dismiss';

/** Ana sayfada: uygulama ana ekrana eklenmemişse iPhone / Android kurulum adımlarını gösterir */
export function InstallCard() {
  const [show, setShow] = useState(false);
  const [os, setOs] = useState<Os>('android');
  const [prompt, setPrompt] = useState<any>(null);
  const [notSafari, setNotSafari] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (standalone) return;
    if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 864e5) return;
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setOs(ios ? 'ios' : 'android');
    setNotSafari(ios && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua));
    setShow(true);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e); };
    const onInstalled = () => setShow(false);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (!show) return null;
  return (
    <section className="install-card" aria-label="Uygulamayı ana ekrana ekle">
      <div className="install-head">
        <img src="/icons/logo-192.png" alt="" width={44} height={44} />
        <div>
          <strong>GÖNDAK'ı telefonunun ana ekranına ekle</strong>
          <p className="small">Uygulama gibi tek dokunuşla açılır, acil çağrı ve duyuru bildirimleri gelir. Mağazadan indirmen gerekmez.</p>
        </div>
        <button type="button" className="install-x" aria-label="Kapat" title="Gizle" onClick={() => { localStorage.setItem(KEY, String(Date.now())); setShow(false); }}>×</button>
      </div>

      <div className="seg install-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={os === 'ios'} className={os === 'ios' ? 'on' : ''} onClick={() => setOs('ios')}>📱 iPhone</button>
        <button type="button" role="tab" aria-selected={os === 'android'} className={os === 'android' ? 'on' : ''} onClick={() => setOs('android')}>🤖 Android</button>
      </div>

      {os === 'ios' ? (
        <ol className="install-steps">
          {notSafari && <li className="warn">Bu sayfayı <b>Safari</b> ile aç (adres: gondak.dijispark.com).</li>}
          <li>Ekranın altındaki <b>Paylaş</b> simgesine dokun <svg className="share-ico" viewBox="0 0 24 24" width="18" height="18" aria-label="Paylaş simgesi"><path d="M12 3v12M8 7l4-4 4 4" fill="none" stroke="#0a84ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 10H6v10h12V10h-2" fill="none" stroke="#0a84ff" strokeWidth="2" strokeLinejoin="round"/></svg>.</li>
          <li>Açılan listeyi aşağı kaydır, <b>"Ana Ekrana Ekle"</b>ye dokun.</li>
          <li>Sağ üstteki <b>"Ekle"</b>ye dokun.</li>
          <li>Ana ekrandaki <b>GÖNDAK</b> simgesinden aç, giriş yap ve çıkan şeritten <b>"Bildirimleri aç"</b>a dokun.</li>
          <li className="muted">Bildirimler için iOS 16.4 veya üzeri gerekir.</li>
        </ol>
      ) : (
        <>
          {prompt && (
            <p><button type="button" className="btn btn-primary" onClick={async () => { prompt.prompt(); const r = await prompt.userChoice; setPrompt(null); if (r?.outcome === 'accepted') setShow(false); }}>📲 Şimdi ana ekrana ekle</button></p>
          )}
          <ol className="install-steps">
            <li>Sayfayı <b>Chrome</b> ile aç.</li>
            <li>Sağ üstteki <b>⋮</b> menüsüne dokun.</li>
            <li><b>"Uygulamayı yükle"</b> ya da <b>"Ana ekrana ekle"</b>yi seç, ardından <b>"Yükle"</b>ye dokun.</li>
            <li>Ana ekrandaki <b>GÖNDAK</b> simgesinden aç, giriş yap ve <b>"Bildirimleri aç"</b>a dokun.</li>
          </ol>
        </>
      )}
    </section>
  );
}
