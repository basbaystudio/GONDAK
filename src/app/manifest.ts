import type { MetadataRoute } from 'next';
import { BASE } from '@/lib/util';

export default function manifest(): MetadataRoute.Manifest {
  const b = BASE + '/';
  return {
    name: 'GÖNDAK Üye Paneli',
    short_name: 'GÖNDAK',
    description: 'Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği üye paneli',
    id: b,
    start_url: b,
    scope: b,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4f2ec',
    theme_color: '#111111',
    lang: 'tr',
    icons: [
      { src: `${BASE}/icons/logo-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${BASE}/icons/logo-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${BASE}/icons/maskable-192.png`, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: `${BASE}/icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Acil Çağrılar', url: `${BASE}/acil` },
      { name: 'Etkinlik Takvimi', url: `${BASE}/takvim` },
    ],
  };
}
