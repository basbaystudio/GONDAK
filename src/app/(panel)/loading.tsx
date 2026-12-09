'use client';
import { useEffect, useState } from 'react';

/** Menüden bir sayfaya dokununca hemen görünür: "bir şey oluyor" hissi verir. */
export default function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="spin" aria-hidden />
      <p>Sayfa açılıyor…</p>
      {slow && (
        <div className="page-loading-slow">
          <p>Bu sayfa normalden uzun sürüyor. İnternetinizi kontrol edip tekrar deneyin.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>🔄 Sayfayı yenile</button>
        </div>
      )}
    </div>
  );
}
