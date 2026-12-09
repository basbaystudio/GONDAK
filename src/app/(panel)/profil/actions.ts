'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { AVAILABILITY } from '@/lib/util';

export async function setAvailabilityAction(v: string) {
  const u = await requireUser();
  if (!AVAILABILITY[v]) return;
  await sql`update members set availability = ${v}, availability_at = now(), availability_until = null where id = ${u.id}`;
  revalidatePath('/', 'layout');
}
