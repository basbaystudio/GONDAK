import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, fmtDateTime } from '@/lib/util';
import { Card, PageHead, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { SignaturePad } from '@/components/signature';
import { signAgreementAction } from '../actions';
import { bodyHash } from '@/lib/agreements';

export const metadata = { title: 'Belge imzala' };
const KIND: Record<string, string> = { sozlesme: 'Sözleşme', feragatname: 'Feragatname', kvkk: 'Aydınlatma metni / açık rıza' };

export default async function SignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ uye?: string }> }) {
  const u = await requireUser();
  const aid = Number((await params).id) || 0;
  const [a] = await sql`select * from agreements where id = ${aid}`;
  if (!a) notFound();
  // Yönetim başka bir üyenin imzasını görüntüleyebilir
  const other = Number((await searchParams).uye) || 0;
  const canSee = has(u, 'documents.view') || has(u, 'documents.manage');
  const mid = other && canSee ? other : u.id;
  const [rec] = await sql`select ma.*, m.first_name, m.last_name, r.first_name as r_first, r.last_name as r_last from member_agreements ma
    join members m on m.id = ma.member_id left join members r on r.id = ma.recorded_by where ma.agreement_id = ${aid} and ma.member_id = ${mid}`;
  const hash = await bodyHash(a as any);
  const self = mid === u.id;
  return (
    <>
      <PageHead title={a.title} sub={`${KIND[a.kind] ?? a.kind}${a.version ? ` · Sürüm ${a.version}` : ''}${a.is_required ? ' · Zorunlu' : ''}`}>
        <Link className="btn btn-ghost" href={self ? '/profil#belgeler' : `/uyeler/${mid}`}>Geri</Link>
      </PageHead>
      <Card title="Belge metni">
        {a.description && <p className="muted small">{a.description}</p>}
        {a.body?.trim() ? <div className="doc-body">{a.body}</div> : <p className="alert alert-info">Bu belgenin metni henüz sisteme eklenmedi. Yönetim metni ekleyince buradan okuyup imzalayabilirsiniz.</p>}
        {rec?.method === 'online' && rec.body_hash && rec.body_hash !== hash && <p className="small text-red">Not: Bu imza, belgenin daha önceki bir metnine atılmıştır.</p>}
      </Card>
      {rec ? (
        <Card title={`✅ İmzalandı${self ? '' : ` — ${rec.first_name} ${rec.last_name}`}`}>
          <dl className="kv">
            <dt>Tarih</dt><dd>{rec.signed_at ? fmtDateTime(rec.signed_at) : fmtDate(rec.signed_date)}</dd>
            <dt>Yöntem</dt><dd>{rec.method === 'online' ? 'Online (panel üzerinden)' : `Elden, ıslak imza${rec.r_first ? ` — kaydeden: ${rec.r_first} ${rec.r_last}` : ''}`}</dd>
            {rec.signed_name && <><dt>Yazılan ad soyad</dt><dd>{rec.signed_name}</dd></>}
            {!self && rec.sign_ip && <><dt>IP / cihaz</dt><dd className="small">{rec.sign_ip} · {rec.sign_ua}</dd></>}
          </dl>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {rec.signature && <img className="sig-img" src={rec.signature} alt="İmza" />}
        </Card>
      ) : self && !u.system_account && a.is_active && a.body?.trim() ? (
        <Card title="✍️ İmzala" className="card-alert">
          <form action={signAgreementAction} className="form">
            <Hidden id={aid} hash={hash} />
            <label className="check"><input type="checkbox" name="accept" value="1" required /> <span>Yukarıdaki metni <b>okudum, anladım ve kabul ediyorum.</b></span></label>
            <label>Adınız soyadınız<input name="signed_name" required minLength={5} maxLength={120} autoComplete="name" placeholder={`${u.first_name} ${u.last_name}`} /></label>
            <div><span className="small"><b>İmzanız</b></span><SignaturePad /></div>
            <Submit className="btn btn-primary btn-lg">✍️ İmzala ve gönder</Submit>
            <p className="muted small">İmzanız; tarih, saat ve cihaz bilgisiyle birlikte kaydedilir ve dernek yönetimi tarafından görülebilir.</p>
          </form>
        </Card>
      ) : !self ? <Card><p className="muted">Bu üye belgeyi henüz imzalamadı.</p></Card> : null}
    </>
  );
}
