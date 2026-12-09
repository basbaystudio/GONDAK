import 'server-only';
import { headers } from 'next/headers';
import { sql } from './db';
import { randomToken, sha256 } from './crypto';
import { BASE, slugUsername } from './util';

export const INVITE_DAYS = 7;

/** Ad soyaddan benzersiz kullanıcı adı: ahmet.yilmaz, doluysa ahmet.yilmaz2 … */
export async function uniqueUsername(first: string, last: string, exceptId = 0): Promise<string> {
  let base = slugUsername(first, last).slice(0, 55);
  if (base.length < 3) base = (base + 'uye').slice(0, 55);
  const taken = new Set((await sql`select username from members where username like ${base + '%'} and id <> ${exceptId}`).map((r) => r.username));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(base + i)) return base + i;
}

/** Üyenin hesabını hazırlar (kullanıcı adı yoksa üretir, girişi açar) ve yeni bir davet linki üretir. Eski kullanılmamış linkler geçersiz olur. */
export async function createInvite(memberId: number, actorId: number): Promise<string> {
  const [m] = await sql`select id, first_name, last_name, username from members where id = ${memberId}`;
  if (!m.username) {
    const username = await uniqueUsername(m.first_name, m.last_name, memberId);
    await sql`update members set username = ${username}, login_enabled = true, updated_at = now() where id = ${memberId}`;
  } else {
    await sql`update members set login_enabled = true where id = ${memberId}`;
  }
  const token = randomToken(24);
  await sql`update invites set used_at = now() where member_id = ${memberId} and used_at is null`;
  await sql`insert into invites (token_hash, member_id, created_by, expires_at)
    values (${sha256(token)}, ${memberId}, ${actorId}, now() + ${INVITE_DAYS + ' days'}::interval)`;
  return token;
}

export async function findInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const [r] = await sql`select i.id, i.member_id, i.expires_at, i.used_at, m.first_name, m.last_name, m.username, m.status
    from invites i join members m on m.id = i.member_id where i.token_hash = ${sha256(token)}`;
  if (!r || r.used_at || new Date(r.expires_at) < new Date() || r.status !== 'aktif') return null;
  return r;
}

export async function siteOrigin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'gondak.dijispark.com';
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}${BASE}`;
}

/** Türkiye cep numarasını WhatsApp biçimine çevirir: 0532 111 22 33 → 905321112233 */
export function waNumber(phone?: string | null): string | null {
  let d = String(phone ?? '').replace(/\D/g, '');
  if (!d) return null;
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '9' + d;
  if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return d.length >= 11 ? d : null;
}

export function inviteMessage(firstName: string, username: string, link: string) {
  return [
    `Merhaba ${firstName} 👋`,
    `GÖNDAK Üye Paneli'ne hesabın açıldı.`,
    ``,
    `👤 Kullanıcı adın: ${username}`,
    ``,
    `🔑 Şifreni oluşturmak için bu linke dokun (${INVITE_DAYS} gün geçerli):`,
    link,
    ``,
    `Şifreni oluşturunca panel açılır. Sonra ekrandaki adımlarla uygulamayı telefonunun ana ekranına ekleyebilirsin.`,
  ].join('\n');
}

export function waLink(phone: string | null | undefined, text: string) {
  const n = waNumber(phone);
  return `https://wa.me/${n ?? ''}?text=${encodeURIComponent(text)}`;
}
