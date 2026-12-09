'use client';
import { useTransition, useState } from 'react';
import { AVAILABILITY } from '@/lib/util';
import { setAvailabilityAction } from './actions';

export function AvailabilityPicker({ current }: { current: string }) {
  const [val, setVal] = useState(current);
  const [pending, start] = useTransition();
  return (
    <div className="avail-picker" aria-busy={pending}>
      {Object.entries(AVAILABILITY).map(([k, v]) => (
        <button key={k} type="button" className={val === k ? 'on' : ''} disabled={pending}
          onClick={() => { setVal(k); start(() => setAvailabilityAction(k)); }}>
          <span className={`avail avail-${k}`}>{v}</span>
        </button>
      ))}
    </div>
  );
}
