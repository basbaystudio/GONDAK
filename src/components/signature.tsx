'use client';
import { useEffect, useRef, useState } from 'react';

/** Parmakla / fareyle imza alanı. İmzayı PNG (data URL) olarak gizli "signature" alanına yazar. */
export function SignaturePad({ name = 'signature' }: { name?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState('');
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const strokes = useRef(0);

  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      const ctx = c.getContext('2d')!;
      ctx.scale(dpr, dpr); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b2a6b';
      strokes.current = 0; setData('');
    };
    fit();
    window.addEventListener('orientationchange', fit);
    return () => window.removeEventListener('orientationchange', fit);
  }, []);

  const pos = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent) => { e.preventDefault(); canvas.current!.setPointerCapture(e.pointerId); drawing.current = true; last.current = pos(e);
    const ctx = canvas.current!.getContext('2d')!; ctx.beginPath(); ctx.arc(last.current.x, last.current.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = '#0b2a6b'; ctx.fill(); };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const p = pos(e); const ctx = canvas.current!.getContext('2d')!;
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last.current = p;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false; last.current = null; strokes.current++;
    setData(canvas.current!.toDataURL('image/png'));
  };
  const clear = () => { const c = canvas.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); strokes.current = 0; setData(''); };

  return (
    <div className="sig">
      <canvas ref={canvas} className="sig-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} aria-label="İmza alanı" />
      <div className="sig-foot">
        <span className="muted small">{data ? '✓ İmza alındı' : '☝️ Parmağınızla (bilgisayarda fareyle) yukarıdaki kutuya imzanızı atın'}</span>
        <button type="button" className="btn btn-sm btn-ghost" onClick={clear}>Temizle</button>
      </div>
      {/* İmza atılmadan form gönderilemesin diye: boşken required bir alan */}
      <input type="text" name={name} value={data} required readOnly className="sig-hidden" tabIndex={-1} aria-hidden="true"
        onInvalid={(e) => (e.target as HTMLInputElement).setCustomValidity('Lütfen imza alanına imzanızı atın.')} onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')} />
    </div>
  );
}

/** Yönetim: belge metni alanını örnek taslakla doldurur (kaydetmeden önce okunup düzenlenmeli). */
export function TemplateFill({ target, text }: { target: string; text: string }) {
  return (
    <button type="button" className="btn btn-sm" onClick={() => {
      const el = document.querySelector<HTMLTextAreaElement>(`textarea[name="${target}"]`);
      if (!el) return;
      if (el.value.trim() && !confirm('Mevcut metnin yerine örnek taslak yazılsın mı?')) return;
      el.value = text; el.focus();
    }}>📄 Örnek taslağı doldur</button>
  );
}
