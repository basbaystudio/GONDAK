import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fmtDateTime, OP_KINDS } from '@/lib/util';
import { Card, PageHead, Hidden, MemberLink } from '@/components/ui';
import { Submit, RowFilter } from '@/components/client';
import { saveParticipantsAction, deleteOperationAction } from '../actions';
import { OperationForm } from '../form';

export const metadata = { title: 'Görev' };

export default async function OperationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ duzenle?: string }> }) {
  const u = await requirePerm('members.view', 'operations.manage');
  const id = Number((await params).id) || 0;
  const [op] = await sql`select * from operations where id = ${id}`;
  if (!op) notFound();
  const manage = has(u, 'operations.manage');
  const parts = await sql`select om.*, m.first_name, m.last_name from operation_members om join members m on m.id = om.member_id where om.operation_id = ${id} order by m.first_name`;
  const all = manage ? await sql`select id, first_name, last_name, status from members where not system_account order by status, first_name` : [];
  const byId = new Map(parts.map((p) => [p.member_id, p]));
  const total = parts.reduce((s, p) => s + (p.hours ?? 0), 0);
  return (
    <>
      <PageHead title={op.title} sub={`${OP_KINDS[op.kind]} · ${fmtDateTime(op.start_at)}${op.end_at ? ' – ' + fmtDateTime(op.end_at) : ''}${op.location ? ' · ' + op.location : ''}`}>
        {op.callout_id && <Link className="btn btn-ghost" href={`/acil/${op.callout_id}`}>Acil çağrı</Link>}
        {manage && <Link className="btn" href={`/gorevler/${id}?duzenle=1#op-form`}>✏️ Düzenle</Link>}
        <Link className="btn btn-ghost" href="/gorevler">Tüm görevler</Link>
      </PageHead>
      {(await searchParams).duzenle && manage && <OperationForm op={op} />}
      <div className="grid-2">
        <Card title="Rapor">{op.report ? <p className="ann-body">{op.report}</p> : <p className="muted">Rapor girilmemiş.</p>}</Card>
        <Card title="Katılımcılar" count={parts.length} actions={<span className="muted small">Toplam {total} saat</span>}>
          <ul className="plain-list">{parts.map((p) => <li key={p.member_id}><MemberLink m={p as any} /> <span className="muted small">{p.task ?? ''}{p.hours != null ? ` · ${p.hours} saat` : ''}</span></li>)}</ul>
          {!parts.length && <p className="muted">Katılımcı eklenmemiş.</p>}
        </Card>
      </div>
      {manage && (
        <Card title="Katılımcıları düzenle" actions={<span className="muted small">Saat boş bırakılırsa başlangıç–bitiş süresi yazılır</span>}>
          <form action={saveParticipantsAction} className="form">
            <Hidden id={id} />
            <div className="filters"><RowFilter selector=".op-row" placeholder="Üye ara" /></div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Katıldı</th><th>Üye</th><th>Görevi</th><th>Saat</th></tr></thead>
              <tbody>{all.map((m) => {
                const p = byId.get(m.id);
                return (
                  <tr key={m.id} className="op-row" data-name={`${m.first_name} ${m.last_name}`.toLocaleLowerCase('tr')}>
                    <td><input type="checkbox" name="member" value={m.id} defaultChecked={!!p} aria-label={`${m.first_name} katıldı`} /></td>
                    <td>{m.first_name} {m.last_name}{m.status !== 'aktif' && <span className="muted small"> (pasif)</span>}</td>
                    <td><input name={`task_${m.id}`} defaultValue={p?.task ?? ''} maxLength={120} placeholder="Örn. Ekip lideri" /></td>
                    <td><input name={`hours_${m.id}`} defaultValue={p?.hours ?? ''} inputMode="decimal" size={5} /></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
            <Submit>💾 Katılımcıları kaydet</Submit>
          </form>
          <hr />
          <form action={deleteOperationAction}><Hidden id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Görev kaydı silinsin mi?">Görev kaydını sil</Submit></form>
        </Card>
      )}
    </>
  );
}
