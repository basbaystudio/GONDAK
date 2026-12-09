import { OP_KINDS } from '@/lib/util';
import { Card, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveOperationAction } from './actions';

export function OperationForm({ op }: { op: Record<string, any> | null }) {
  const f = op ?? {};
  const dl = (v?: string | null) => (v ? v.slice(0, 16).replace(' ', 'T') : '');
  return (
    <Card title={op ? 'Görevi düzenle' : 'Yeni görev kaydı'} id="op-form">
      <form action={saveOperationAction} className="form form-grid">
        <Hidden id={f.id ?? 0} />
        <label className="span-2">Başlık *<input name="title" required maxLength={200} defaultValue={f.title ?? ''} /></label>
        <label>Tür<select name="kind" defaultValue={f.kind ?? 'operasyon'}>{Object.entries(OP_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Yer<input name="location" maxLength={200} defaultValue={f.location ?? ''} /></label>
        <label>Başlangıç *<input type="datetime-local" name="start_at" required defaultValue={dl(f.start_at)} /></label>
        <label>Bitiş<input type="datetime-local" name="end_at" defaultValue={dl(f.end_at)} /></label>
        <label className="span-2">Rapor / notlar<textarea name="report" rows={4} defaultValue={f.report ?? ''} /></label>
        <Submit>💾 Kaydet</Submit>
      </form>
    </Card>
  );
}
