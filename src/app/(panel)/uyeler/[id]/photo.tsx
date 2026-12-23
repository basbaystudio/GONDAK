'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { photoAction } from '../actions';

const V = 280; // kırpma alanı (px, kare)
const OUT = 600; // kaydedilen fotoğraf (px, kare)

/** Fotoğrafın üzerine tıklayınca dosya/kamera açılır; seçilen fotoğraf kırpılıp yüklenir */
export function PhotoEditor({ id, hasPhoto, children }: { id: number; hasPhoto: boolean; children: React.ReactNode }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const upload = (file: Blob, name: string) => {
    const fd = new FormData();
    fd.set('id', String(id));
    fd.set('photo', file, name);
    start(async () => { await photoAction(fd); });
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f);
    // Tarayıcı açamıyorsa (ör. bilgisayarda HEIC) kırpmadan doğrudan yükle; sunucu ortadan kırpar
    const test = new Image();
    test.onload = () => setSrc(url);
    test.onerror = () => { URL.revokeObjectURL(url); upload(f, f.name); };
    test.src = url;
  };

  const remove = () => {
    if (!confirm('Fotoğraf kaldırılsın mı?')) return;
    const fd = new FormData();
    fd.set('id', String(id)); fd.set('remove', '1');
    start(async () => { await photoAction(fd); });
  };

  return (
    <div className={`photo-edit ${pending ? 'busy' : ''}`}>
      <label title={hasPhoto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}>
        {children}
        <span className="photo-cta">{pending ? 'Yükleniyor…' : hasPhoto ? '📷 Değiştir' : '📷 Fotoğraf ekle'}</span>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
      </label>
      {hasPhoto && !pending && <button type="button" className="photo-remove" onClick={remove}>Kaldır</button>}
      {src && (
        <Cropper src={src} onCancel={() => { URL.revokeObjectURL(src); setSrc(null); }}
          onDone={(blob) => { URL.revokeObjectURL(src); setSrc(null); upload(blob, 'foto.jpg'); }} />
      )}
    </div>
  );
}

function Cropper({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (b: Blob) => void }) {
  const img = useRef<HTMLImageElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1); // 1 = alanı tam kaplar
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  const base = nat ? V / Math.min(nat.w, nat.h) : 1;
  const s = base * zoom;
  const clamp = (p: { x: number; y: number }, sc = s) => nat
    ? { x: Math.min(0, Math.max(V - nat.w * sc, p.x)), y: Math.min(0, Math.max(V - nat.h * sc, p.y)) }
    : p;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const onLoad = () => {
    const el = img.current!;
    const n = { w: el.naturalWidth, h: el.naturalHeight };
    const b = V / Math.min(n.w, n.h);
    setNat(n);
    setPos({ x: (V - n.w * b) / 2, y: (V - n.h * b) / 2 });
  };

  // Yakınlaştırırken merkez sabit kalsın
  const setZoomAround = (z: number) => {
    const nz = Math.min(4, Math.max(1, z));
    const ns = base * nz;
    const cx = (V / 2 - pos.x) / s, cy = (V / 2 - pos.y) / s;
    setPos(clamp({ x: V / 2 - cx * ns, y: V / 2 - cy * ns }, ns));
    setZoom(nz);
  };

  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom };
      drag.current = null;
    } else drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  };
  const move = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setZoomAround(pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d));
    } else if (drag.current) {
      setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
    }
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (!pointers.current.size) drag.current = null;
  };

  const save = () => {
    if (!nat) return;
    const c = document.createElement('canvas');
    c.width = OUT; c.height = OUT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.current!, -pos.x / s, -pos.y / s, V / s, V / s, 0, 0, OUT, OUT);
    c.toBlob((b) => b && onDone(b), 'image/jpeg', 0.9);
  };

  return (
    <div className="crop-modal" role="dialog" aria-modal="true" aria-label="Fotoğrafı kırp">
      <div className="crop-box">
        <h3>Fotoğrafı ayarla</h3>
        <p className="muted small">Parmağınızla kaydırın, iki parmakla ya da alttaki çubukla yakınlaştırın. Yüz ortada olsun.</p>
        <div className="crop-view" style={{ width: V, height: V }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => setZoomAround(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={img} src={src} alt="" onLoad={onLoad} draggable={false}
            style={{ width: nat ? nat.w * s : undefined, height: nat ? nat.h * s : undefined, transform: `translate(${pos.x}px, ${pos.y}px)`, visibility: nat ? 'visible' : 'hidden' }} />
          <div className="crop-ring" />
        </div>
        <label className="crop-zoom">🔍<input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoomAround(Number(e.target.value))} aria-label="Yakınlaştır" /></label>
        <div className="crop-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Vazgeç</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!nat}>✓ Kaydet</button>
        </div>
      </div>
    </div>
  );
}
