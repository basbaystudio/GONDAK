import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDate, today } from '@/lib/util';
import { Card, PageHead, Hidden, MemberLink } from '@/components/ui';
import { Submit, RowFilter } from '@/components/client';
import { setDuesAmountAction, addPaymentAction, deletePaymentAction } from './actions';

export const metadata = { title: 'Aidat Takibi' };
const tl = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' ₺';

export default async function DuesPage({ searchParams }: { searchParams: Promise<{ yil?: string; uye?: string }> }) {
  await requirePerm('dues.manage');
  const sp = await searchParams;
  const year = Number(sp.yil) || Number(today().slice(0, 4));
  const [[dy], rows, payments] = await Promise.all([
    sql`select amount from dues_years where year = ${year}`,
    sql`select m.id, m.first_name, m.last_name, coalesce(sum(p.amount), 0)::float as paid, max(p.paid_at) as last
      from members m left join dues_payments p on p.member_id = m.id and p.year = ${year}
      where m.status = 'aktif' and not m.system_account group by m.id order by m.first_name, m.last_name`,
    sql`select p.*, m.first_name, m.last_name from dues_payments p join members m on m.id = p.member_id where p.year = ${year} order by p.paid_at desc, p.id desc limit 200`,
  ]);
  const amount = dy?.amount ?? 0;
  const paidFull = rows.filter((r) => amount && r.paid >= amount).length;
  const total = payments.reduce((s, p) => s + p.amount, 0);
  const expected = amount * rows.length;
  return (
    <>
      <PageHead title="Aidat Takibi" sub={`${year} yılı: kim ödedi, kim ödemedi. Ödeme girmek için üyenin satırına dokunun.`}>
        <Link className="btn btn-ghost" href={`/aidat?yil=${year - 1}`}>‹ {year - 1}</Link>
        <Link className="btn btn-ghost" href={`/aidat?yil=${year + 1}`}>{year + 1} ›</Link>
      </PageHead>
      <section className="stats">
        <div className="stat"><span className="stat-num">{amount ? tl(amount) : '—'}</span><span className="stat-label">Yıllık aidat</span></div>
        <div className="stat stat-green"><span className="stat-num">{paidFull}</span><span className="stat-label">Ödemesi tamam</span></div>
        <div className="stat stat-gray"><span className="stat-num">{rows.length - paidFull}</span><span className="stat-label">Eksik / ödemedi</span></div>
        <div className="stat stat-yellow"><span className="stat-num">{tl(total)}</span><span className="stat-label">Tahsil edilen{expected ? ` / ${tl(expected)}` : ''}</span></div>
      </section>
      <div className="grid-2">
        <Card title="Ödeme kaydet">
          <form action={addPaymentAction} className="form form-grid">
            <Hidden year={year} />
            <label className="span-2">Üye<select name="member_id" required defaultValue={sp.uye ?? ''}><option value="">Seçin…</option>{rows.map((r) => <option key={r.id} value={r.id}>{r.first_name} {r.last_name}</option>)}</select></label>
            <label>Tutar (₺)<input name="amount" required inputMode="decimal" defaultValue={amount || ''} /></label>
            <label>Tarih<input type="date" name="paid_at" defaultValue={today()} /></label>
            <label>Yöntem<select name="method"><option value="nakit">Nakit</option><option value="havale">Havale / EFT</option><option value="kart">Kart</option><option value="diger">Diğer</option></select></label>
            <label>Not / makbuz no<input name="note" maxLength={200} /></label>
            <Submit>💾 Kaydet</Submit>
          </form>
          <hr />
          <form action={setDuesAmountAction} className="form inline-form">
            <Hidden year={year} />
            <label>{year} yıllık aidat tutarı (₺)<input name="amount" inputMode="decimal" defaultValue={amount || ''} required /></label>
            <Submit className="btn">💾 Tutarı kaydet</Submit>
          </form>
        </Card>
        <Card title="Üyeler">
          <div className="filters"><RowFilter selector=".due-row" placeholder="Üye ara" /></div>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Üye</th><th>Ödenen</th><th>Durum</th><th /></tr></thead>
            <tbody>{rows.map((r) => {
              const ok = amount ? r.paid >= amount : r.paid > 0;
              return (
                <tr key={r.id} className="due-row" data-name={`${r.first_name} ${r.last_name}`.toLocaleLowerCase('tr')}>
                  <td><MemberLink m={r as any} /></td><td>{tl(r.paid)}{r.last && <span className="muted small"> · {fmtDate(r.last)}</span>}</td>
                  <td>{ok ? <span className="badge badge-green">Ödendi</span> : r.paid > 0 ? <span className="badge badge-amber">Eksik {amount ? tl(amount - r.paid) : ''}</span> : <span className="badge badge-red">Ödenmedi</span>}</td>
                  <td>{!ok && <Link className="btn btn-sm btn-ghost" href={`/aidat?yil=${year}&uye=${r.id}`}>💰 Ödeme gir</Link>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </Card>
      </div>
      <Card title="Ödemeler" count={payments.length}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Tarih</th><th>Üye</th><th>Tutar</th><th>Yöntem</th><th>Not</th><th /></tr></thead>
          <tbody>{payments.map((p) => (
            <tr key={p.id}><td>{fmtDate(p.paid_at)}</td><td><MemberLink m={p as any} /></td><td>{tl(p.amount)}</td><td>{p.method}</td><td>{p.note}</td>
              <td><form action={deletePaymentAction}><Hidden id={p.id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Ödeme kaydı silinsin mi?">🗑 Sil</Submit></form></td></tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}
