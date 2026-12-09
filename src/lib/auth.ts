import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { ensureSchema } from './migrate';
import { sql } from './db';
import { sha256, randomToken } from './crypto';
import { ALL_PERMS, type Perm } from './perms';
import { BASE } from './util';

const COOKIE = 'gondak_sid';
const SESSION_DAYS = 30;

export type User = {
  id: number;
  first_name: string;
  last_name: string;
  username: string;
  photo_key: string | null;
  must_change_password: boolean;
  system_account: boolean;
  status: string;
  availability: string;
  roles: { id: number; name: string; is_system: boolean }[];
  perms: Set<Perm>;
  isAdmin: boolean;
};

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get('x-forwarded-for')?.split(',')[0] || h.get('x-real-ip') || '').trim().slice(0, 64);
}

export const currentUser = cache(async (): Promise<User | null> => {
  await ensureSchema();
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await sql`
    select m.id, m.first_name, m.last_name, m.username, m.photo_key, m.must_change_password, m.system_account, m.status, m.availability, m.login_enabled
    from sessions s join members m on m.id = s.member_id
    where s.id = ${sha256(token)} and s.expires_at > now()`;
  if (!u || !u.login_enabled) return null;
  const roles = await sql`select r.id, r.name, r.is_system, r.permissions from roles r join member_roles mr on mr.role_id = r.id where mr.member_id = ${u.id}`;
  const perms = new Set<Perm>();
  let isAdmin = false;
  for (const r of roles) {
    if (r.is_system) { isAdmin = true; ALL_PERMS.forEach((p) => perms.add(p)); }
    for (const p of (r.permissions as string[]) ?? []) if ((ALL_PERMS as string[]).includes(p)) perms.add(p as Perm);
  }
  return { ...(u as any), roles: roles.map((r) => ({ id: r.id, name: r.name, is_system: r.is_system })), perms, isAdmin };
});

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect('/login');
  return u;
}

export async function can(p: Perm): Promise<boolean> {
  const u = await currentUser();
  return !!u && u.perms.has(p);
}

export async function requirePerm(...any: Perm[]): Promise<User> {
  const u = await requireUser();
  if (!any.some((p) => u.perms.has(p))) redirect('/?err=' + encodeURIComponent('Bu işlem için yetkiniz yok.'));
  return u;
}

export function has(u: User | null, p: Perm): boolean {
  return !!u && u.perms.has(p);
}

/** Üyenin kendi kaydı ya da yetki */
export function canViewMember(u: User, id: number) { return u.id === id || u.perms.has('members.view'); }
export function canViewSensitive(u: User, id: number) { return u.id === id || u.perms.has('members.sensitive'); }
export function canViewDocs(u: User, id: number) { return u.id === id || u.perms.has('documents.view') || u.perms.has('documents.manage'); }

export async function attemptLogin(usernameRaw: string, password: string): Promise<string | null> {
  const username = usernameRaw.trim().toLocaleLowerCase('tr');
  if (!username || !password) return 'Kullanıcı adı ve şifre gerekli.';
  const ip = await clientIp();
  const [{ byUser, byIp }] = await sql`
    select count(*) filter (where username = ${username}) as "byUser", count(*) filter (where ip = ${ip}) as "byIp"
    from login_attempts where success = false and created_at > now() - interval '15 minutes'`;
  if (byUser >= 5 || byIp >= 30) return 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.';

  const [m] = await sql`select id, password_hash, login_enabled from members where username = ${username}`;
  const ok = !!m && m.login_enabled && !!m.password_hash && (await bcrypt.compare(password, m.password_hash));
  if (!m) await bcrypt.compare(password, '$2b$10$CwTycUXWue0Thq9StjUM0uJ8.wdtwYgTnhmM6mNMBBBdxJpQQ1VhK'); // zamanlama eşitleme
  await sql`insert into login_attempts (username, ip, success) values (${username}, ${ip}, ${ok})`;
  if (!ok) return 'Kullanıcı adı veya şifre hatalı.';

  await createSession(m.id);
  await sql`update members set last_login_at = now() where id = ${m.id}`;
  await sql`delete from login_attempts where created_at < now() - interval '30 days'`;
  await sql`delete from sessions where expires_at < now()`;
  return null;
}

export async function createSession(memberId: number) {
  const token = randomToken(32);
  const h = await headers();
  await sql`insert into sessions (id, member_id, expires_at, user_agent, ip)
    values (${sha256(token)}, ${memberId}, now() + ${SESSION_DAYS + ' days'}::interval, ${(h.get('user-agent') || '').slice(0, 255)}, ${await clientIp()})`;
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: (BASE || '') + '/', maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await sql`delete from sessions where id = ${sha256(t)}`;
  jar.delete({ name: COOKIE, path: (BASE || '') + '/' });
}

export async function hashPassword(p: string) {
  return bcrypt.hash(p, 11);
}

export async function verifyPassword(p: string, h: string | null) {
  return !!h && bcrypt.compare(p, h);
}

export { notFound };
