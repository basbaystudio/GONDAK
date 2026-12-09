import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PageHead, Avatar, Avail, Badge } from '@/components/ui';
import { RowFilter } from '@/components/client';

const waNum = (t: string) => { const d = t.replace(/\D/g, ''); return d.startsWith('0') ? '9' + d : d.length === 10 ? '90' + d : d; };

export const metadata = { title: 'Üye Rehberi' };

/** Tüm üyelerin görebildiği iletişim rehberi: yalnızca ad, ekip, telefon, e-posta ve müsaitlik */
export default async function DirectoryPage() {
  const u = await requireUser();
  const rows = await sql`select id, first_name, last_name, photo_key, team, phone, email, availability, is_operational
    from members where status = 'aktif' and not system_account order by first_name, last_name`;
  const full = has(u, 'members.view');
  const badges = await sql`select distinct on (mt.member_id, t.id) mt.member_id, t.id, t.name, t.badge_key from member_trainings mt join trainings t on t.id = mt.training_id
    where t.badge_key is not null and t.is_active and (mt.expiry_date is null or mt.expiry_date >= current_date)`;
  return (
    <>
      <PageHead title="Üye Rehberi" sub={`${rows.length} aktif üye · iletişim bilgileri`} />
      <div className="filters"><RowFilter selector=".dir-card" placeholder="İsim, ekip veya telefon ara" /></div>
      <div className="member-grid">
        {rows.map((m) => {
          const tel = (m.phone ?? '').replace(/[^\d+]/g, '');
          const name = `${m.first_name} ${m.last_name}`;
          return (
            <div key={m.id} className="member-card dir-card" data-name={`${name} ${m.team ?? ''} ${m.phone ?? ''}`.toLocaleLowerCase('tr')}>
              <Avatar m={m as any} />
              <div className="mc-body">
                {full || m.id === u.id ? <Link href={`/uyeler/${m.id}`}><strong>{name}</strong></Link> : <strong>{name}</strong>}
                <span className="muted small">{m.team || 'Ekip atanmamış'}{m.is_operational ? ' · Operasyonel' : ''}</span>
                {m.phone && <a href={`tel:${tel}`} className="small">📞 {m.phone}</a>}
                {m.email && <a href={`mailto:${m.email}`} className="small">✉️ {m.email}</a>}
                {tel && <a className="small" href={`https://wa.me/${waNum(tel)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                <Avail v={m.availability} />
                <span className="badge-row">{badges.filter((b) => b.member_id === m.id).map((b) => <Badge key={b.id} t={b as any} size={30} />)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
