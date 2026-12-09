'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';

export function Flash() {
  const [msgs, setMsgs] = useState<{ t: string; m: string }[]>([]);
  const sp = useSearchParams();
  useEffect(() => {
    const u = new URL(window.location.href);
    if (!sp.get('ok') && !sp.get('err') && !sp.get('info')) return;
    const out: { t: string; m: string }[] = [];
    if (u.searchParams.get('ok')) out.push({ t: 'success', m: u.searchParams.get('ok')! });
    if (u.searchParams.get('info')) out.push({ t: 'info', m: u.searchParams.get('info')! });
    if (u.searchParams.get('err')) out.push({ t: 'error', m: u.searchParams.get('err')! });
    if (out.length) {
      setMsgs(out);
      ['ok', 'err', 'info'].forEach((k) => u.searchParams.delete(k));
      window.history.replaceState(window.history.state, '', u.pathname + (u.search || '') + u.hash);
    }
  }, [sp]);
  return (
    <>
      {msgs.map((x, i) => (
        <div key={i} className={`alert alert-${x.t} flash`} role="status">
          {x.m}
          <button type="button" aria-label="Kapat" onClick={() => setMsgs((s) => s.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
    </>
  );
}

export function Submit({ children, className = 'btn btn-primary', confirm: msg, name, value }: { children: ReactNode; className?: string; confirm?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending}
      name={name}
      value={value}
      onClick={(e) => { if (msg && !window.confirm(msg)) e.preventDefault(); }}
    >
      {pending ? 'Kaydediliyor…' : children}
    </button>
  );
}

export function NavToggle() {
  return (
    <button className="icon-btn only-mobile menu-btn" aria-label="Menü" onClick={() => document.body.classList.toggle('nav-open')}>
      <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18" /></svg><span className="menu-word">MENÜ</span>
    </button>
  );
}

export function NavCloser() {
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (document.body.classList.contains('nav-open') && (!t.closest('.sidebar,.icon-btn') || t.closest('.sidebar a'))) document.body.classList.remove('nav-open');
    };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, []);
  return null;
}

export function CopyButton({ text, label = 'Kopyala' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true))}>{done ? 'Kopyalandı ✓' : label}</button>;
}

export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const r = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') r.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [r, seconds]);
  return null;
}

/** Yoklama listesi: sayaç, tümünü işaretle, arama */
export function AttendanceTools({ total }: { total: number }) {
  const [count, setCount] = useState(0);
  const [q, setQ] = useState('');
  useEffect(() => {
    const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>('.att-check'));
    const upd = () => setCount(boxes().filter((b) => b.checked).length);
    upd();
    boxes().forEach((b) => b.addEventListener('change', upd));
    return () => boxes().forEach((b) => b.removeEventListener('change', upd));
  }, []);
  useEffect(() => {
    const ql = q.toLocaleLowerCase('tr');
    document.querySelectorAll<HTMLElement>('.att-row').forEach((r) => { r.hidden = !!ql && !(r.dataset.name || '').includes(ql); });
  }, [q]);
  const toggleAll = () => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('.att-check'));
    const allOn = boxes.every((b) => b.checked);
    boxes.forEach((b) => { b.checked = !allOn; });
    setCount(allOn ? 0 : boxes.length);
  };
  return (
    <div className="form-inline" style={{ marginBottom: '.75rem' }}>
      <input type="search" className="grow" placeholder="İsim ara…" value={q} onChange={(e) => setQ(e.target.value)} />
      <span><b>{count}</b> / {total} işaretli</span>
      <button type="button" className="btn btn-ghost" onClick={toggleAll}>Tümünü işaretle / kaldır</button>
    </div>
  );
}

/** Basit arama filtresi: data-name içeren satırları süzer */
export function RowFilter({ selector, placeholder = 'Ara…' }: { selector: string; placeholder?: string }) {
  const [q, setQ] = useState('');
  useEffect(() => {
    const ql = q.toLocaleLowerCase('tr');
    document.querySelectorAll<HTMLElement>(selector).forEach((r) => { r.hidden = !!ql && !(r.dataset.name || '').includes(ql); });
  }, [q, selector]);
  return <input type="search" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />;
}

export function PrintButton() {
  return <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Yazdır</button>;
}
