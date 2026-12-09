'use server';
import { redirect } from 'next/navigation';
import { attemptLogin } from '@/lib/auth';
import { sql } from '@/lib/db';

export async function loginAction(fd: FormData) {
  const username = String(fd.get('username') ?? '');
  const err = await attemptLogin(username, String(fd.get('password') ?? ''));
  if (err) redirect('/login?err=' + encodeURIComponent(err));
  await sql`insert into audit_log (actor_id, action, entity, entity_id)
    select id, 'login', 'member', id from members where username = ${username.trim().toLocaleLowerCase('tr')}`;
  redirect('/');
}
