import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Card, PageHead, Hidden, MemberLink } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveAgreementAction } from './actions';
import { TemplateFill } from '@/components/signature';
import { TEMPLATES } from '@/lib/agreements';

export const metadata = { title: 'Sözleşme ve Feragatnameler' };
const KINDS: Record<string, string> = { sozlesme: 'Sözleşme', feragatname: 'Feragatname', kvkk: 'KVKK aydınlatma / açık rıza' };

export default async function AgreementsPage({ searchParams }: { searchParams: Promise<{ duzenle?: string }> }) {
  await requirePerm('documents.manage');
  const edit = Number((await searchParams).duzenle) || 0;
  const rows = await sql`select a.*, (select count(*)::int from member_agreements ma join members m on m.id = ma.member_id where ma.agreement_id = a.id and m.status = 'aktif') as signed
    from agreements a order by a.is_active desc, a.title`;
  const [{ active }] = await sql`select count(*)::int as active from members where status = 'aktif' and not system_account`;
  const missing = await sql`select m.id, m.first_name, m.last_name, string_agg(a.title, ', ' order by a.title) as titles
    from members m cross join agreements a
    where m.status = 'aktif' and not m.system_account and a.is_active and a.is_required
      and not exists (select 1 from member_agreements ma where ma.member_id = m.id and ma.agreement_id = a.id)
    group by m.id order by m.first_name`;
  const e = rows.find((r) => r.id === edit);
  return (
    <>
      <PageHead title="İmzalanacak Belgeler" sub="Üyeler bu belgeleri kendi telefonlarından okuyup parmaklarıyla imzalayabilir (Profilim → İmzalamanız gereken belgeler). Elden imzalananlar üye kartından işlenir." />
      <div className="grid-2">
        <Card title="Belgeler">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Başlık</th><th>Tür</th><th>İmzalayan (aktif)</th><th /></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className={a.is_active ? '' : 'muted'}>
                <td><Link href={`/belge/${a.id}`}><b>{a.title}</b></Link>{!a.body && <span className="badge badge-red">Metin yok</span>}{a.version && <span className="muted small"> v{a.version}</span>} {a.is_required && <span className="badge badge-warn">Zorunlu</span>}</td>
                <td>{KINDS[a.kind] ?? a.kind}</td><td>{a.signed} / {active}</td>
                <td><Link className="btn btn-sm btn-ghost" href={`/sozlesmeler?duzenle=${a.id}`}>✏️ Düzenle</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
        <Card title={e ? 'Düzenle' : 'Yeni sözleşme / feragatname'}>
          <form action={saveAgreementAction} className="form" key={edit}>
            <Hidden id={e?.id ?? 0} />
            <label>Başlık *<input name="title" required maxLength={200} defaultValue={e?.title ?? ''} /></label>
            <label>Tür<select name="kind" defaultValue={e?.kind ?? 'sozlesme'}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Sürüm<input name="version" maxLength={20} defaultValue={e?.version ?? ''} /></label>
            <label>Kısa açıklama<textarea name="description" rows={2} defaultValue={e?.description ?? ''} /></label>
            <label>Belge metni (üyenin okuyup imzalayacağı tam metin)<textarea name="body" rows={12} maxLength={60000} defaultValue={e?.body ?? ''} placeholder="Metni buraya yapıştırın. Metin olmadan üyeler online imzalayamaz." /></label>
            <div className="actions"><TemplateFill target="body" text={TEMPLATES[e?.kind ?? 'sozlesme'] ?? TEMPLATES.sozlesme} /><span className="muted small">Örnek taslak bir başlangıçtır; kaydetmeden önce dernek olarak okuyup düzenleyin.</span></div>
            <p className="muted small">Metni değiştirirseniz <b>sürüm numarasını artırın</b>. Daha önce imzalayanların imzası eski metne ait olarak kalır.</p>
            <label className="check"><input type="checkbox" name="is_required" value="1" defaultChecked={e ? !!e.is_required : true} /> Her aktif üye imzalamalı</label>
            {e && <label className="check"><input type="checkbox" name="is_active" value="1" defaultChecked={!!e.is_active} /> Aktif</label>}
            <div className="actions"><Submit>💾 Kaydet</Submit>{e && <Link className="btn btn-ghost" href="/sozlesmeler">Vazgeç</Link>}</div>
          </form>
        </Card>
      </div>
      <Card title="Eksik imzası olan aktif üyeler" count={missing.length}>
        {!missing.length ? <p className="muted">Tüm aktif üyelerin zorunlu imzaları tamam.</p> : (
          <ul className="plain-list">{missing.map((m) => <li key={m.id}><MemberLink m={m as any} /> — <span className="muted">{m.titles}</span></li>)}</ul>
        )}
      </Card>
    </>
  );
}
