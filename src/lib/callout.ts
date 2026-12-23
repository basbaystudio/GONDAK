import 'server-only';
import { sql } from './db';

/** Çağrı türleri */
export const CALLOUT_KINDS: Record<string, { label: string; prefix: string; icon: string }> = {
  olay: { label: 'Olay / arama kurtarma', prefix: 'ACİL ÇAĞRI', icon: '🚨' },
  toplanti: { label: 'Acil toplantı', prefix: 'ACİL TOPLANTI', icon: '📣' },
};
export const kindOf = (k?: string | null) => CALLOUT_KINDS[k ?? 'olay'] ?? CALLOUT_KINDS.olay;

/**
 * "m" takma adlı members satırının, "aud" kitlesine dahil olup olmadığını söyleyen SQL koşulu.
 * Kitle: 'all' | 'operational' | 'unit:<id>' | 'role:<id>'
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const inAudience = (aud: any) => sql`(${aud}::text = 'all'
  or (${aud}::text = 'operational' and m.is_operational)
  or ${aud}::text = 'unit:' || m.unit_id
  or exists (select 1 from member_roles mr where mr.member_id = m.id and ${aud}::text = 'role:' || mr.role_id))`;

/** Seçilebilecek hedefler (form için) ve her birinde kaç aktif üye olduğu */
export async function audienceOptions() {
  const [units, roles] = await Promise.all([
    sql`select u.id, u.name, (select count(*)::int from members m where m.unit_id = u.id and m.status = 'aktif' and not m.system_account) as n from units u order by u.name`,
    sql`select r.id, r.name, (select count(*)::int from member_roles mr join members m on m.id = mr.member_id where mr.role_id = r.id and m.status = 'aktif' and not m.system_account) as n
      from roles r order by r.name`,
  ]);
  return { units, roles };
}

/** Kitlenin okunur adı */
export async function audienceLabel(aud: string): Promise<string> {
  if (aud === 'all') return 'Tüm aktif üyeler';
  if (aud === 'operational') return 'Operasyonel üyeler';
  const [t, id] = aud.split(':');
  if (t === 'unit') { const [r] = await sql`select name from units where id = ${Number(id)}`; return r ? `${r.name} birimi` : 'Birim'; }
  if (t === 'role') { const [r] = await sql`select name from roles where id = ${Number(id)}`; return r ? r.name : 'Rol'; }
  return aud;
}

/** Kitledeki, girişi açık aktif üyelerin id'leri (bildirim gönderilecekler) */
export async function audienceMemberIds(aud: string): Promise<number[]> {
  const rows = await sql`select m.id from members m where m.login_enabled and m.status = 'aktif' and ${inAudience(aud)}`;
  return rows.map((r) => r.id);
}
