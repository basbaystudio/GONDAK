import { Card, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveUnitAction } from './actions';

export function UnitForm({ unit, people }: { unit: Record<string, any> | null; people: { id: number; first_name: string; last_name: string }[] }) {
  const f = unit ?? {};
  return (
    <Card title={unit ? 'Birimi düzenle' : 'Yeni birim'} id="unit-form">
      <form action={saveUnitAction} className="form form-grid">
        <Hidden id={f.id ?? 0} />
        <label>Birim adı *<input name="name" required maxLength={80} defaultValue={f.name ?? ''} placeholder="Örn. Arama Kurtarma" /></label>
        <label>Birim sorumlusu<select name="leader_id" defaultValue={f.leader_id ?? ''}><option value="">—</option>{people.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}</select></label>
        <label className="span-2">Açıklama<input name="description" maxLength={255} defaultValue={f.description ?? ''} /></label>
        <label>Sıra<input type="number" name="sort" defaultValue={f.sort ?? 0} /></label>
        {unit && <label className="check"><input type="checkbox" name="is_active" value="1" defaultChecked={!!f.is_active} /> Aktif</label>}
        <Submit>💾 Kaydet</Submit>
      </form>
    </Card>
  );
}
