'use client';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { previewImportAction, commitImportAction, type PreviewState } from './actions';

function Btn({ children, cls = 'btn btn-primary' }: { children: React.ReactNode; cls?: string }) {
  const { pending } = useFormStatus();
  return <button className={cls} disabled={pending}>{pending ? 'Lütfen bekleyin…' : children}</button>;
}

const COLS: [string, string][] = [['first_name', 'Ad'], ['last_name', 'Soyad'], ['tc', 'TC'], ['member_no', 'No'], ['phone', 'Telefon'], ['join_date', 'Katılım'], ['blood_type', 'Kan'], ['unit', 'Birim'], ['status', 'Durum']];

export function ImportForm() {
  const [state, action] = useActionState<PreviewState, FormData>(previewImportAction, {});
  const ok = state.rows?.filter((r) => !r._errors.length).length ?? 0;
  return (
    <>
      <section className="card">
        <h2>2. Dosyayı yükleyin</h2>
        <form action={action} className="form">
          <input type="file" name="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required />
          <Btn>Önizle</Btn>
        </form>
        {state.error && <p className="alert alert-error">{state.error}</p>}
      </section>
      {state.rows && (
        <section className="card">
          <h2>3. Kontrol edin ve aktarın</h2>
          <p><b>{ok}</b> satır aktarılmaya hazır{state.rows.length - ok ? <>, <b className="text-red">{state.rows.length - ok}</b> satırda sorun var (aktarılmayacak)</> : null}.</p>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Satır</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}<th>Operasyonel</th><th>Sorun</th></tr></thead>
            <tbody>{state.rows.map((r) => (
              <tr key={r._line} className={r._errors.length ? 'row-err' : ''}>
                <td>{r._line}</td>{COLS.map(([k]) => <td key={k}>{String(r[k] ?? '')}</td>)}<td>{r.is_operational ? 'Evet' : 'Hayır'}</td>
                <td className="small">{r._errors.join(', ') || (r._newUnit ? '✓ (yeni birim oluşturulacak)' : '✓')}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {state.token && (
            <form action={commitImportAction} className="form">
              <input type="hidden" name="token" value={state.token} />
              <Btn>{ok} üyeyi aktar</Btn>
            </form>
          )}
        </section>
      )}
    </>
  );
}
