import Link from 'next/link';
import type { ReactNode } from 'react';
import { BASE, daysUntil, WARN_DAYS, AVAILABILITY, fmtDate } from '@/lib/util';

const ICONS: Record<string, ReactNode> = {
  home: <><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14.5c2.8 0 5 1.6 5 4.5" /></>,
  check: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 12l3 3 5-6" /></>,
  book: <><path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4z" /><path d="M20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z" /></>,
  file: <><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6" /><path d="M9 13h8M9 17h6" /></>,
  shield: <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" />,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
  logout: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  calendar: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></>,
  bell: <><path d="M6 16V11a6 6 0 0112 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  power: <><path d="M12 2v10" /><path d="M5.6 6.6a8 8 0 1012.8 0" /></>,
  siren: <><path d="M7 18v-6a5 5 0 0110 0v6" /><path d="M5 21h14v-3H5z" /><path d="M12 2v2M4.2 5.2l1.4 1.4M19.8 5.2l-1.4 1.4" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  box: <><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>,
  truck: <><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8" /><circle cx="6" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>,
  wallet: <><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M2 10h20M16 15h2" /></>,
  megaphone: <><path d="M3 10v4h4l7 5V5L7 10z" /><path d="M18 8a5 5 0 010 8" /></>,
  upload: <><path d="M12 16V4M6 10l6-6 6 6" /><path d="M4 20h16" /></>,
};

export function Icon({ name }: { name: string }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function Avatar({ m, cls = '' }: { m: { id: number; first_name?: string; last_name?: string; photo_key?: string | null }; cls?: string }) {
  if (m.photo_key) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`avatar ${cls}`} src={`${BASE}/api/foto/${m.id}?v=${m.photo_key.slice(-8)}`} alt="" loading="lazy" />;
  }
  const ini = ((m.first_name?.[0] ?? '?') + (m.last_name?.[0] ?? '')).toLocaleUpperCase('tr');
  return <span className={`avatar avatar-ini ${cls}`}>{ini}</span>;
}

export function ExpiryBadge({ d, show }: { d?: string | null; show?: boolean }) {
  const n = daysUntil(d);
  if (n === null) return null;
  const pre = show ? <span className="nowrap">{fmtDate(d)} </span> : null;
  if (n < 0) return <>{pre}<span className="badge badge-red">Süresi doldu</span></>;
  if (n <= WARN_DAYS) return <>{pre}<span className="badge badge-amber">{n} gün kaldı</span></>;
  return <>{pre}<span className="badge badge-green">Geçerli</span></>;
}

export function Avail({ v }: { v?: string | null }) {
  const k = v || 'musait';
  return <span className={`avail avail-${k}`}>{AVAILABILITY[k] ?? k}</span>;
}

export function Kv({ label, children }: { label: string; children?: ReactNode }) {
  const empty = children === null || children === undefined || children === '' || children === false;
  return (
    <div className="kv">
      <dt>{label}</dt>
      <dd>{empty ? <span className="muted">—</span> : children}</dd>
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Card({ title, count, actions, children, className = '', id }: { title?: ReactNode; count?: number; actions?: ReactNode; children?: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || actions) && (
        <div className="card-head">
          {title && <h2>{title}{count !== undefined && <span className="count">{count}</span>}</h2>}
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted">{children}</p>;
}

export function MemberLink({ m }: { m: { member_id?: number; id?: number; first_name: string; last_name: string } }) {
  return <Link href={`/uyeler/${m.member_id ?? m.id}`}>{m.first_name} {m.last_name}</Link>;
}

export function Hidden(props: Record<string, string | number | null | undefined>) {
  return <>{Object.entries(props).map(([k, v]) => <input key={k} type="hidden" name={k} value={v ?? ''} />)}</>;
}

/** Eğitim rozeti (eğitim kataloğunda görsel yüklenmişse) */
export function Badge({ t, size = 28 }: { t: { id?: number; training_id?: number; name?: string; badge_key?: string | null }; size?: number }) {
  if (!t.badge_key) return null;
  // eslint-disable-next-line @next/next/no-img-element
  // Hazır rozetler public/rozetler altında durur; yüklenen rozetler depodan /api/rozet ile gelir
  const src = t.badge_key.startsWith('rozetler/') ? `${BASE}/${t.badge_key}` : `${BASE}/api/rozet/${t.training_id ?? t.id}?v=${t.badge_key.slice(-12, -4)}`;
  return <img className="tr-badge" src={src} alt={t.name ?? 'Rozet'} title={t.name} width={size} height={size} loading="lazy" />;
}

export const afadValid = (m: { afad_accredited?: boolean; afad_expiry?: string | null }) =>
  !!m.afad_accredited && !(m.afad_expiry && (daysUntil(m.afad_expiry) ?? 0) < 0);

/** Üye kartında eğitim rozetlerinden ayrı duran AFAD akreditasyon mührü */
export function AfadSeal({ m }: { m: { afad_accredited?: boolean; afad_expiry?: string | null; afad_no?: string | null } }) {
  if (!afadValid(m)) return null;
  return (
    <div className="accred" title="AFAD Kentsel Arama Kurtarma akreditasyonu">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${BASE}/rozetler/afad-kentsel-arama-kurtarma.png`} alt="" width={84} height={84} />
      <div>
        <span className="accred-kicker">Akrediteli gönüllü</span>
        <strong>AFAD Kentsel<br />Arama Kurtarma</strong>
        <span className="accred-meta">{m.afad_no ? `No ${m.afad_no}` : ''}{m.afad_no && m.afad_expiry ? ' · ' : ''}{m.afad_expiry ? `${fmtDate(m.afad_expiry)} tarihine kadar` : ''}</span>
      </div>
    </div>
  );
}

/** Resmi (devlet onaylı) belgeler: AFAD akreditasyonu, ilk yardım ve telsiz lisansı — eğitimlerden ayrı, yan yana */
type OfficialM = {
  afad_accredited?: boolean; afad_expiry?: string | null; afad_no?: string | null;
  first_aid?: boolean; first_aid_expiry?: string | null; first_aid_no?: string | null;
  radio?: boolean; radio_expiry?: string | null; radio_no?: string | null; radio_class?: string | null; radio_callsign?: string | null;
};
const expired = (d?: string | null) => !!d && (daysUntil(d) ?? 0) < 0;
const until = (no?: string | null, exp?: string | null) =>
  [no ? `No ${no}` : '', exp ? (expired(exp) ? `Süresi doldu (${fmtDate(exp)})` : `${fmtDate(exp)} tarihine kadar`) : ''].filter(Boolean).join(' · ');

function FirstAidIcon() {
  return (
    <svg viewBox="0 0 84 84" width={84} height={84} aria-hidden="true">
      <circle cx="42" cy="42" r="40" fill="#fff" stroke="#c8102e" strokeWidth="5" />
      <path d="M33 18h18v15h15v18H51v15H33V51H18V33h15z" fill="#c8102e" />
    </svg>
  );
}
function RadioIcon() {
  return (
    <svg viewBox="0 0 84 84" width={84} height={84} aria-hidden="true">
      <circle cx="42" cy="42" r="40" fill="#fff" stroke="#111" strokeWidth="5" />
      <rect x="28" y="30" width="28" height="36" rx="5" fill="#111" />
      <rect x="47" y="14" width="4" height="18" rx="2" fill="#111" />
      <rect x="32" y="35" width="20" height="10" rx="2" fill="#ffd400" />
      <circle cx="36" cy="55" r="3" fill="#fff" /><circle cx="48" cy="55" r="3" fill="#fff" />
      <path d="M58 24a10 10 0 0 1 0 14M63 19a17 17 0 0 1 0 24" stroke="#111" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function OfficialCerts({ m }: { m: OfficialM }) {
  const items: { key: string; cls: string; icon: ReactNode; kicker: string; title: ReactNode; meta: string; exp: boolean }[] = [];
  if (m.afad_accredited) items.push({ key: 'afad', cls: 'accred', kicker: 'AFAD akreditasyonu', title: <>AFAD Kentsel<br />Arama Kurtarma</>, meta: until(m.afad_no, m.afad_expiry), exp: expired(m.afad_expiry),
    // eslint-disable-next-line @next/next/no-img-element
    icon: <img src={`${BASE}/rozetler/afad-kentsel-arama-kurtarma.png`} alt="" width={84} height={84} /> });
  if (m.first_aid) items.push({ key: 'fa', cls: 'accred accred-fa', kicker: 'Resmi sertifika', title: <>İlk Yardım<br />Sertifikası</>, meta: until(m.first_aid_no, m.first_aid_expiry), exp: expired(m.first_aid_expiry), icon: <FirstAidIcon /> });
  if (m.radio) items.push({ key: 'radio', cls: 'accred accred-radio', kicker: 'Resmi lisans', title: <>Telsiz<br />Lisansı{m.radio_class ? ` · ${m.radio_class}` : ''}</>,
    meta: [m.radio_callsign ? `Çağrı işareti ${m.radio_callsign}` : '', until(m.radio_no, m.radio_expiry)].filter(Boolean).join(' · '), exp: expired(m.radio_expiry), icon: <RadioIcon /> });
  if (!items.length) return null;
  return (
    <div className="official">
      <span className="ph-badges-title">Resmi belgeler</span>
      <div className="official-row">
        {items.map((x) => (
          <div key={x.key} className={`${x.cls}${x.exp ? ' accred-exp' : ''}`}>
            {x.icon}
            <div>
              <span className="accred-kicker">{x.exp ? 'Süresi doldu' : x.kicker}</span>
              <strong>{x.title}</strong>
              {x.meta && <span className="accred-meta">{x.meta}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Liste ve rehberde fotoğrafın köşesinde küçük AFAD kalkanı */
export function AvatarAfad({ m, cls = '' }: { m: { id: number; first_name?: string; last_name?: string; photo_key?: string | null; afad_accredited?: boolean; afad_expiry?: string | null }; cls?: string }) {
  return (
    <span className="av-wrap">
      <Avatar m={m} cls={cls} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {afadValid(m) && <img className="av-afad" src={`${BASE}/rozetler/afad-kentsel-arama-kurtarma.png`} alt="AFAD akrediteli" title="AFAD Kentsel Arama Kurtarma akrediteli" width={26} height={26} />}
    </span>
  );
}

/** AFAD akreditasyonu işaretli (ve süresi geçmemiş) üyelere otomatik verilen rozet */
export function AfadBadge({ m, size = 28 }: { m: { afad_accredited?: boolean; afad_expiry?: string | null }; size?: number }) {
  if (!m.afad_accredited || (m.afad_expiry && (daysUntil(m.afad_expiry) ?? 0) < 0)) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="tr-badge" src={`${BASE}/rozetler/afad-kentsel-arama-kurtarma.png`} alt="AFAD Kentsel Arama Kurtarma akreditasyonu" title="AFAD Kentsel Arama Kurtarma akrediteli" width={size} height={size} loading="lazy" />;
}

/** Rozet + altında eğitimin adı (rozetteki yazı küçük boyutta okunamayabildiği için) */
export function BadgeTile({ t, size = 64 }: { t: { id?: number; training_id?: number; name?: string; badge_key?: string | null }; size?: number }) {
  return (
    <figure className="badge-tile" style={{ width: size + 34 }}>
      <Badge t={t} size={size} />
      <figcaption>{t.name}</figcaption>
    </figure>
  );
}
