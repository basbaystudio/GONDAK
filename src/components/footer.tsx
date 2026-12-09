import { BASE } from '@/lib/util';

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="sf-inner">
        <div className="sf-org">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/icons/logo-96.png`} alt="" width={28} height={28} />
          <span><strong>GÖNDAK</strong> · Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği · 1999</span>
        </div>
        <div className="sf-meta">
          <span className="sf-emerg">Acil: <a href="tel:112">112</a></span>
          <a className="credit" href="https://dijispark.com" target="_blank" rel="noopener" title="dijispark.com">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/icons/dijispark-dark.png`} alt="Dijispark" width={55} height={14} />
            <span>gönüllü projesidir</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
