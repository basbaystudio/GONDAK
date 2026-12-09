'use client';
import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { WEEKDAYS, type Schedule } from '@/lib/schedule';
import { saveWeeklyAvailabilityAction } from './actions';

function Save() {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary" disabled={pending}>{pending ? 'Kaydediliyor…' : 'Kaydet'}</button>;
}

export function WeeklyAvailabilityForm({ initial }: { initial: Schedule }) {
  type Row = { mode: string; from: string; to: string };
  const [rows, setRows] = useState<Record<string, Row>>(() => Object.fromEntries(WEEKDAYS.map(([k]) => [k, {
    mode: initial[k]?.all ? 'tum' : initial[k]?.from ? 'saat' : 'yok', from: initial[k]?.from ?? '18:00', to: initial[k]?.to ?? '23:00',
  }])));
  const set = (k: string, v: Partial<Row>) => setRows((r) => ({ ...r, [k]: { ...r[k], ...v } }));
  const copyMonday = () => setRows((r) => ({ ...r, ...Object.fromEntries(['2', '3', '4', '5'].map((k) => [k, { ...r['1'] }])) }));
  const modes = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.mode]));
  return (
    <form action={saveWeeklyAvailabilityAction} className="form weekly">
      {WEEKDAYS.map(([k, name]) => (
        <div key={k} className={`weekly-row mode-${modes[k]}`}>
          <b>{name}</b>
          <div className="seg" role="radiogroup" aria-label={name}>
            {[['yok', 'Müsait değil'], ['tum', 'Tüm gün'], ['saat', 'Saat aralığı']].map(([v, l]) => (
              <label key={v} className={modes[k] === v ? 'on' : ''}>
                <input type="radio" name={`mode_${k}`} value={v} checked={modes[k] === v} onChange={() => set(k, { mode: v })} />{l}
              </label>
            ))}
          </div>
          <span className="weekly-times" hidden={modes[k] !== 'saat'}>
            <input type="time" name={`from_${k}`} value={rows[k].from} onChange={(e) => set(k, { from: e.target.value })} aria-label={`${name} başlangıç`} />
            <span>–</span>
            <input type="time" name={`to_${k}`} value={rows[k].to} onChange={(e) => set(k, { to: e.target.value })} aria-label={`${name} bitiş`} />
          </span>
        </div>
      ))}
      <p className="muted small">Gece yarısını geçen aralıklar da girilebilir (örn. 22:00–06:00).</p>
      <div className="actions"><Save /><button type="button" className="btn btn-ghost" onClick={copyMonday}>Pazartesiyi hafta içine kopyala</button></div>
    </form>
  );
}
