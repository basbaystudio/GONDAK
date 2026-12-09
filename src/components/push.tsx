'use client';
import { useEffect, useState } from 'react';
import { BASE } from '@/lib/util';

function b64ToUint8(s: string) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function subscribe(vapid: string) {
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(vapid) }));
  await fetch(`${BASE}/api/push`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
}

/** Service worker kaydı + PWA olarak kurulmuşsa bildirim izni şeridi */
export function PushSetup({ vapid }: { vapid: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    if (!('PushManager' in window) || !('Notification' in window) || !vapid) return;
    if (Notification.permission === 'granted') { subscribe(vapid).catch(() => {}); return; }
    if (Notification.permission === 'denied') return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    const dismissed = Number(localStorage.getItem('gondak-push-dismiss') || 0);
    if (standalone && Date.now() - dismissed > 3 * 864e5) setShow(true);
  }, [vapid]);

  if (!show) return null;
  return (
    <div className="push-banner">
      <span>🔔 Acil çağrı, duyuru ve etkinliklerden anında haberdar olmak için bildirimleri açın.</span>
      <span className="actions">
        <button className="btn btn-sm btn-primary" onClick={async () => {
          const p = await Notification.requestPermission();
          setShow(false);
          if (p === 'granted') await subscribe(vapid).catch(() => {});
        }}>Bildirimleri aç</button>
        <button className="btn btn-sm btn-ghost" onClick={() => { localStorage.setItem('gondak-push-dismiss', String(Date.now())); setShow(false); }}>Daha sonra</button>
      </span>
    </div>
  );
}

/** Profil sayfasında: bildirim durumunu gösterip açma/test imkânı */
export function PushToggle({ vapid }: { vapid: string }) {
  const [state, setState] = useState<string>('…');
  useEffect(() => {
    if (!('Notification' in window) || !('PushManager' in window)) { setState('unsupported'); return; }
    setState(Notification.permission);
  }, []);
  if (state === 'unsupported') return <p className="muted small">Bu tarayıcı bildirimleri desteklemiyor. iPhone'da önce Safari &gt; Paylaş &gt; "Ana Ekrana Ekle" ile kurun, uygulamayı ana ekrandan açın.</p>;
  if (state === 'granted') return <p className="small"><span className="badge badge-green">Bildirimler açık</span></p>;
  if (state === 'denied') return <p className="small"><span className="badge badge-red">Bildirimler engellenmiş</span> <span className="muted">Tarayıcı / telefon ayarlarından izin verin.</span></p>;
  return (
    <button className="btn btn-sm btn-primary" onClick={async () => {
      const p = await Notification.requestPermission();
      setState(p);
      if (p === 'granted') await subscribe(vapid).catch(() => {});
    }}>Bu cihazda bildirimleri aç</button>
  );
}
