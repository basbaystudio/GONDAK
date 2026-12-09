'use server';
import { redirect } from 'next/navigation';
import { requireUser, verifyPassword, hashPassword } from '@/lib/auth';
import { sql } from '@/lib/db';
import { audit } from '@/lib/audit';
import { passwordProblem } from '@/lib/util';

export async function changePasswordAction(fd: FormData) {
  const u = await requireUser();
  const cur = String(fd.get('current') ?? ''), nw = String(fd.get('new') ?? ''), rep = String(fd.get('repeat') ?? '');
  const [m] = await sql`select password_hash from members where id = ${u.id}`;
  let err = '';
  if (!(await verifyPassword(cur, m.password_hash))) err = 'Mevcut şifre hatalı.';
  else if (passwordProblem(nw)) err = passwordProblem(nw)!;
  else if (nw !== rep) err = 'Yeni şifreler eşleşmiyor.';
  else if (nw === cur) err = 'Yeni şifre eskisiyle aynı olamaz.';
  if (err) redirect('/sifre?err=' + encodeURIComponent(err));
  await sql`update members set password_hash = ${await hashPassword(nw)}, must_change_password = false, updated_at = now() where id = ${u.id}`;
  await audit('password.change', 'member', u.id);
  redirect('/?ok=' + encodeURIComponent('Şifreniz güncellendi.'));
}
