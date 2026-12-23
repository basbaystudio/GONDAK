'use client';
import { useEffect, useRef, useState } from 'react';
import { BASE } from '@/lib/util';

type P = { code: string; type: 'p' | 'reel'; v?: number };

/** Yalnızca kapağı gerçekten yüklenen paylaşımları gösterir. Hiçbiri yüklenmezse bölümün tamamını gizler. */
export function IgGrid({ posts, sectionId, keepSection }: { posts: P[]; sectionId: string; keepSection: boolean }) {
  const [ok, setOk] = useState<Record<string, boolean>>({});
  const ref = useRef<HTMLDivElement>(null);
  const done = posts.every((p) => p.code in ok);
  const shown = posts.filter((p) => ok[p.code]);
  useEffect(() => {
    // Hidrasyondan önce yüklenmiş/başarısız olmuş görseller için ilk durum
    ref.current?.querySelectorAll('img').forEach((img, i) => {
      const c = posts[i]?.code;
      if (c && img.complete) setOk((o) => (c in o ? o : { ...o, [c]: img.naturalWidth > 0 }));
    });
  }, [posts]);
  useEffect(() => {
    if (!done || keepSection) return;
    const sec = document.getElementById(sectionId);
    if (sec) sec.style.display = shown.length ? '' : 'none';
  }, [done, shown.length, sectionId, keepSection]);
  return (
    <>
      <div className="ig-grid" ref={ref}>
        {posts.map((p) => (
          <a key={p.code} className="ig-tile" hidden={ok[p.code] !== true} href={`https://www.instagram.com/${p.type}/${p.code}/`} target="_blank" rel="noopener noreferrer" aria-label="Instagram paylaşımını aç">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/api/ig/${p.code}?v=${p.v ?? 0}`} alt="" onLoad={() => setOk((o) => ({ ...o, [p.code]: true }))} onError={() => setOk((o) => ({ ...o, [p.code]: false }))} />
            {p.type === 'reel' && <span className="ig-reel" aria-hidden="true">▶</span>}
          </a>
        ))}
      </div>
      {keepSection && done && !shown.length && <p className="muted small">Paylaşımların resimleri Instagram'dan alınamadı, bu yüzden üyelere bu bölüm gösterilmiyor.</p>}
    </>
  );
}
