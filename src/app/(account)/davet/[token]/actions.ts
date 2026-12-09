'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { createSession, hashPassword } from '@/lib/auth';
import { findInvite } from '@/lib/invite';
import { passwordProblem } from '@/lib/util';
import { sha256 } from '@/lib/crypto';

export async function acceptInviteAction(fd: FormData) {
  const token = String(fd.get('token') ?? '');
  const pw = String(fd.get('password') ?? '');
  const back = (err: string): never => redirect(`/davet/${encodeURIComponent(token)}?err=` + encodeURIComponent(err));
  const inv = await findInvite(token);
  if (!inv) redirect(`/davet/${encodeURIComponent(token)}`);
  const problem = passwordProblem(pw);
  if (problem) back(problem);
  if (pw !== String(fd.get('repeat') ?? '')) back('İki şifre aynı değil. Tekrar yazın.');
  const [used] = await sql`update invites set used_at = now() where token_hash = ${sha256(token)} and used_at is null returning id`;
  if (!used) redirect(`/davet/${encodeURIComponent(token)}`);
  await sql`update members set password_hash = ${await hashPassword(pw)}, must_change_password = false, login_enabled = true, updated_at = now() where id = ${inv!.member_id}`;
  await sql`delete from sessions where member_id = ${inv!.member_id}`;
  await sql`insert into audit_log (actor_id, action, entity, entity_id) values (${inv!.member_id}, 'account.invite_accepted', 'member', ${inv!.member_id})`;
  await createSession(inv!.member_id);
  await sql`update members set last_login_at = now() where id = ${inv!.member_id}`;
  redirect('/?ok=' + encodeURIComponent('Hoş geldin! Şifren kaydedildi, artık panele girebilirsin.'));
}
