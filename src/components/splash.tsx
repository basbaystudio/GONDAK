import { BASE } from '@/lib/util';

/**
 * Ana ekrana eklenmiş uygulama (PWA) açılırken bir kez gösterilen açılış animasyonu:
 * yukarıdan iple bir arama kurtarmacı iner, ardından GÖNDAK logosu belirir.
 * Tarayıcıda normal açılışta gösterilmez. Dokununca hemen kapanır.
 */
export function Splash() {
  // Sayfa boyanmadan önce karar verilsin diye satır içi küçük betik (titreme olmasın)
  const boot = `(function(){try{var d=document.documentElement;var sa=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
if(!sa||sessionStorage.getItem('gondak_splash'))return;sessionStorage.setItem('gondak_splash','1');d.classList.add('splash-on');
var done=function(){d.classList.add('splash-out');setTimeout(function(){d.classList.remove('splash-on','splash-out')},450)};
var t=setTimeout(done,window.matchMedia('(prefers-reduced-motion: reduce)').matches?700:3200);
document.addEventListener('click',function c(e){if(e.target&&e.target.closest&&e.target.closest('.splash')){clearTimeout(t);done();document.removeEventListener('click',c)}});}catch(e){}})();`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot }} />
      <div className="splash" aria-hidden="true">
        <div className="splash-anchor" />
        <div className="splash-light" />
        <div className="splash-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="splash-rescuer" src={`${BASE}/icons/rappel.png`} alt="" width={150} height={185} />
        </div>
        <div className="splash-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/icons/logo-192.png`} alt="" width={132} height={132} />
          <strong>GÖNDAK</strong>
          <span>Gönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği</span>
        </div>
      </div>
    </>
  );
}
