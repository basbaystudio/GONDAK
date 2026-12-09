import { Card, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveVehicleAction } from './actions';
import { VEHICLE_STATUS } from './status';

export function VehicleForm({ v }: { v: Record<string, any> | null }) {
  const f = v ?? {};
  return (
    <Card title={v ? 'Aracı düzenle' : 'Yeni araç'} id="vehicle-form">
      <form action={saveVehicleAction} className="form form-grid">
        <Hidden id={f.id ?? 0} />
        <label>Plaka *<input name="plate" required maxLength={20} defaultValue={f.plate ?? ''} /></label>
        <label>Araç (marka / model)<input name="name" maxLength={120} defaultValue={f.name ?? ''} /></label>
        <label>Model yılı<input type="number" name="model_year" min={1950} max={2100} defaultValue={f.model_year ?? ''} /></label>
        <label>Güncel km<input type="number" name="km" min={0} defaultValue={f.km ?? ''} /></label>
        <label>Durum<select name="status" defaultValue={f.status ?? 'hazir'}>{Object.entries(VEHICLE_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Muayene bitişi<input type="date" name="inspection_expiry" defaultValue={f.inspection_expiry ?? ''} /></label>
        <label>Trafik sigortası bitişi<input type="date" name="insurance_expiry" defaultValue={f.insurance_expiry ?? ''} /></label>
        <label>Kasko bitişi<input type="date" name="kasko_expiry" defaultValue={f.kasko_expiry ?? ''} /></label>
        <label>Sonraki bakım tarihi<input type="date" name="next_service_date" defaultValue={f.next_service_date ?? ''} /></label>
        <label>Sonraki bakım km<input type="number" name="next_service_km" min={0} defaultValue={f.next_service_km ?? ''} /></label>
        <label className="span-2">Notlar<textarea name="notes" rows={2} defaultValue={f.notes ?? ''} /></label>
        <Submit>💾 Kaydet</Submit>
      </form>
    </Card>
  );
}
