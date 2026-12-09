'use server';
import { redirect } from 'next/navigation';
import { destroySession, currentUser } from './auth';
import { audit } from './audit';

export async function logoutAction() {
  const u = await currentUser();
  if (u) await audit('logout', 'member', u.id);
  await destroySession();
  redirect('/login');
}
