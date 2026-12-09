'use client';
import { useEffect, useState } from 'react';
import { recoverFromStale } from '@/components/update-guard';

export default function PanelError({ error, reset }: { error: Error; reset: () => void }) {
  const [updating, setUpdating] = useState(false);
  useEffect(() => { if (recoverFromStale(String(error?.message ?? error))) setUpdating(true); }, [error]);
  if (updating) return <div className="card big-msg"><h1>🔄 Uygulama güncellendi</h1><p>Sayfa yenileniyor, yazdıklarınız kaybolmayacak…</p></div>;
  return (
    <div className="card big-msg">
      <h1>Bir şeyler ters gitti 😕</h1>
      <p>Merak etmeyin, bilgileriniz güvende. Aşağıdaki butona basarak sayfayı yenileyin.</p>
      <div className="actions">
        <button className="btn btn-primary btn-lg" onClick={() => location.reload()}>🔄 Sayfayı yenile</button>
        <button className="btn btn-ghost btn-lg" onClick={() => { reset(); location.href = '/'; }}>🏠 Ana sayfaya dön</button>
      </div>
    </div>
  );
}
