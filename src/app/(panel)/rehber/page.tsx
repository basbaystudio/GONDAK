import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PageHead, Avail, Badge, AvatarAfad } from '@/components/ui';
import { RowFilter } from '@/components/client';
import { cleanSchedule, scheduleSummary } from '@/lib/schedule';

const waNum = (t: string) => { const d = t.replace(/\D/g, ''); return d.startsWith('0') ? '9' + d : d.length === 10 ? '90' + d : d; };

export const metadata = { title: 'Üye Rehberi' };

/** Tüm üyelerin görebildiği iletişim rehberi: yalnızca ad, ekip, telefon, e-posta ve müsaitlik */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<{ birim?: string }> }) {
  const u = await requireUser();
  const birim = Number((await searchParams).birim) || 0;
  const units = await sql`select un.id, un.name, count(m.id)::int as n from units un join members m on m.unit_id = un.id and m.status = 'aktif' and not m.system_account
    group by un.id order by un.sort, un.name`;
  const rows = await sql`select m.id, first_name, last_name, photo_key, un.name as unit_name, phone, email, availability, is_operational, (select string_agg(a.name, ', ' order by a.sort) from member_support_areas x join support_areas a on a.id = x.area_id where x.member_id = m.id) as areas, afad_accredited, afad_expiry, weekly_availability, (un.leader_id = m.id) as is_leader
    from members m left join units un on un.id = m.unit_id where status = 'aktif' and not system_account ${birim ? sql`and m.unit_id = ${birim}` : sql``} order by first_name, last_name`;
  const full = has(u, 'members.view');
  const badges = await sql`select distinct on (mt.member_id, t.id) mt.member_id, t.id, t.name, t.badge_key from member_trainings mt join trainings t on t.id = mt.training_id
    where t.badge_key is not null and t.is_active and (mt.expiry_date is null or mt.expiry_date >= current_date)`;
  return (
    <>
      <PageHead title="Üye Rehberi" sub={`${rows.length} aktif üyenin telefonu burada. Aramak için numaraya dokunun.`} />
      <div className="filters"><RowFilter selector=".dir-card" placeholder="İsim, birim, telefon veya destek alanı ara (örn. fotoğraf)" /></div>
      {units.length > 0 && <div className="tabs tabs-wrap">
        <Link className={`tab ${!birim ? 'active' : ''}`} href="/rehber">Tümü</Link>
        {units.map((x) => <Link key={x.id} className={`tab ${birim === x.id ? 'active' : ''}`} href={`/rehber?birim=${x.id}`}>{x.name} <span className="muted small">{x.n}</span></Link>)}
      </div>}
      <div className="member-grid">
        {rows.map((m) => {
          const tel = (m.phone ?? '').replace(/[^\d+]/g, '');
          const name = `${m.first_name} ${m.last_name}`;
          return (
            <div key={m.id} className="member-card dir-card" data-name={`${name} ${m.unit_name ?? ''} ${m.phone ?? ''} ${m.areas ?? ''}`.toLocaleLowerCase('tr')}>
              <AvatarAfad m={m as any} />
              <div className="mc-body">
                {full || m.id === u.id ? <Link href={`/uyeler/${m.id}`}><strong>{name}</strong></Link> : <strong>{name}</strong>}
                <span className="muted small">{m.unit_name ? <>{m.unit_name}{m.is_leader ? <b> · Birim sorumlusu</b> : ''}</> : 'Birim atanmamış'}{m.is_operational ? ' · Operasyonel' : ''}</span>
                {m.phone && <a href={`tel:${tel}`} className="small">📞 {m.phone}</a>}
                {m.email && <a href={`mailto:${m.email}`} className="small">✉️ {m.email}</a>}
                {tel && <a className="small" href={`https://wa.me/${waNum(tel)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                {m.areas && <span className="small">🤝 {m.areas}</span>}
                <Avail v={m.availability} />
                {Object.keys(m.weekly_availability ?? {}).length > 0 && <span className="small muted">🗓 {scheduleSummary(cleanSchedule(m.weekly_availability))}</span>}
                <span className="badge-row">{badges.filter((b) => b.member_id === m.id).map((b) => <Badge key={b.id} t={b as any} size={30} />)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
