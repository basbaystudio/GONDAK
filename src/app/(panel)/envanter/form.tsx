import { ITEM_STATUS } from '@/lib/util';
import { Card, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveItemAction } from './actions';

export function ItemForm({ item }: { item: Record<string, any> | null }) {
  const f = item ?? {};
  return (
    <Card title={item ? 'Malzemeyi düzenle' : 'Yeni malzeme'} id="item-form">
      <form action={saveItemAction} className="form form-grid">
        <Hidden id={f.id ?? 0} />
        <label className="span-2">Malzeme adı *<input name="name" required maxLength={150} defaultValue={f.name ?? ''} placeholder="Örn. Kask, telsiz, ip, ilk yardım çantası" /></label>
        <label>Kategori<input name="category" maxLength={80} defaultValue={f.category ?? ''} list="inv-cats" /></label>
        <datalist id="inv-cats">{['Kişisel koruyucu', 'Haberleşme', 'İp ve iniş', 'Kesici / kırıcı', 'Aydınlatma', 'Sağlık', 'Kamp', 'Diğer'].map((c) => <option key={c} value={c} />)}</datalist>
        <label>Seri no<input name="serial_no" maxLength={80} defaultValue={f.serial_no ?? ''} /></label>
        <label>Adet<input type="number" name="quantity" min={1} defaultValue={f.quantity ?? 1} /></label>
        <label>Durum<select name="status" defaultValue={f.status ?? 'saglam'}>{Object.entries(ITEM_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Konum<input name="location" maxLength={120} defaultValue={f.location ?? ''} placeholder="Depo, araç…" /></label>
        <label>Son bakım<input type="date" name="last_maintenance" defaultValue={f.last_maintenance ?? ''} /></label>
        <label>Sonraki bakım<input type="date" name="next_maintenance" defaultValue={f.next_maintenance ?? ''} /></label>
        <label>Son kullanma tarihi<input type="date" name="expiry_date" defaultValue={f.expiry_date ?? ''} /></label>
        <label className="span-2">Notlar<textarea name="notes" rows={2} defaultValue={f.notes ?? ''} /></label>
        <Submit>💾 Kaydet</Submit>
      </form>
    </Card>
  );
}
