import type { Metadata, Viewport } from 'next';
import './globals.css';
import { BASE } from '@/lib/util';
import { UpdateGuard } from '@/components/update-guard';
import { Splash } from '@/components/splash';

export const metadata: Metadata = {
  title: { default: 'GÖNDAK Üye Paneli', template: '%s · GÖNDAK' },
  description: 'Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği üye paneli',
  robots: { index: false, follow: false },
  icons: { icon: `${BASE}/icons/favicon-32.png`, apple: `${BASE}/icons/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: 'GÖNDAK', statusBarStyle: 'black' },
};

export const viewport: Viewport = { themeColor: '#111111', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body><Splash />{children}<UpdateGuard /></body>
    </html>
  );
}
