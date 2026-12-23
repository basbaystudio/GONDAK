'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { today } from '@/lib/util';
import { bodyHash } from '@/lib/agreements';

const enc = encodeURIComponent;

export async function signAgreementAction(fd: FormData) {
  const u = await requireUser();
  const aid = Number(fd.get('id'));
  const back = (q: string): never => redirect(`/belge/${aid}?${q}`);
  if (u.system_account) back('err=' + enc('Yönetici (admin) hesabı belge imzalayamaz. Kendi üye hesabınızla girin.'));
  const [a] = await sql`select * from agreements where id = ${aid} and is_active`;
  if (!a) redirect('/profil?err=' + enc('Belge bulunamadı.'));
  if (!a.body?.trim()) back('err=' + enc('Bu belgenin metni henüz eklenmedi.'));
  if (!fd.get('accept')) back('err=' + enc('Lütfen “Okudum, anladım ve kabul ediyorum” kutusunu işaretleyin.'));
  const name = String(fd.get('signed_name') ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
  if (name.length < 5) back('err=' + enc('Lütfen adınızı ve soyadınızı yazın.'));
  const sig = String(fd.get('signature') ?? '');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length < 500) back('err=' + enc('Lütfen imza alanına imzanızı atın.'));
  if (sig.length > 400_000) back('err=' + enc('İmza çok büyük. Temizleyip tekrar deneyin.'));
  if (fd.get('hash') !== (await bodyHash(a as any))) back('err=' + enc('Belge metni siz okurken güncellendi. Lütfen yeni metni okuyup tekrar imzalayın.'));
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 64) || null;
  const ua = (h.get('user-agent') ?? '').slice(0, 300) || null;
  const r = await sql`insert into member_agreements (member_id, agreement_id, signed_date, method, signed_at, signed_name, signature, sign_ip, sign_ua, body_hash, recorded_by)
    values (${u.id}, ${aid}, ${today()}, 'online', now(), ${name}, ${sig}, ${ip}, ${ua}, ${fd.get('hash') as string}, ${u.id})
    on conflict (member_id, agreement_id) do nothing returning id`;
  if (r.length) await audit('agreement.sign_online', 'member', u.id, `${a.title}${a.version ? ' v' + a.version : ''}`);
  redirect('/profil?ok=' + enc(`“${a.title}” imzalandı. Teşekkürler!`) + '#belgeler');
}
