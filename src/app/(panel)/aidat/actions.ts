'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cleanDate, today } from '@/lib/util';

const enc = encodeURIComponent;
const money = (v: FormDataEntryValue | null) => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };

export async function setDuesAmountAction(fd: FormData) {
  await requirePerm('dues.manage');
  const year = Number(fd.get('year')), amount = money(fd.get('amount'));
  if (!year || amount === null) redirect('/aidat?err=' + enc('Geçerli bir tutar girin.'));
  await sql`insert into dues_years (year, amount) values (${year}, ${amount}) on conflict (year) do update set amount = excluded.amount`;
  await audit('dues.amount', 'dues', year, String(amount));
  redirect(`/aidat?yil=${year}&ok=` + enc('Yıllık aidat tutarı kaydedildi.'));
}

export async function addPaymentAction(fd: FormData) {
  const u = await requirePerm('dues.manage');
  const year = Number(fd.get('year')), mid = Number(fd.get('member_id')), amount = money(fd.get('amount'));
  if (!year || !mid || !amount) redirect(`/aidat?yil=${year}&err=` + enc('Üye ve tutar zorunludur.'));
  await sql`insert into dues_payments ${sql({ member_id: mid, year, amount, paid_at: cleanDate(fd.get('paid_at')) || today(),
    method: ['nakit', 'havale', 'kart', 'diger'].includes(String(fd.get('method'))) ? String(fd.get('method')) : 'nakit',
    note: String(fd.get('note') ?? '').slice(0, 200) || null, recorded_by: u.id })}`;
  await audit('dues.payment', 'member', mid, `${year}: ${amount}`);
  redirect(`/aidat?yil=${year}&ok=` + enc('Ödeme kaydedildi.'));
}

export async function deletePaymentAction(fd: FormData) {
  await requirePerm('dues.manage');
  const id = Number(fd.get('id'));
  const [p] = await sql`delete from dues_payments where id = ${id} returning year, member_id, amount`;
  if (p) await audit('dues.payment.delete', 'member', p.member_id, `${p.year}: ${p.amount}`);
  redirect(`/aidat?yil=${p?.year ?? ''}&ok=` + enc('Ödeme silindi.'));
}
