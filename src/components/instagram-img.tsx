'use client';
import { useState } from 'react';
import { BASE } from '@/lib/util';

/** Kapak görseli; alınamazsa Instagram renklerinde bir kutu gösterir (dokununca paylaşım açılır) */
export function IgImg({ code }: { code: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span className="ig-fallback">📸<small>Paylaşımı aç</small></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${BASE}/api/ig/${code}`} alt="" loading="lazy" onError={() => setBad(true)} />;
}
