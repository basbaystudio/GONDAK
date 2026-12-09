import { EVENT_CATS } from '@/lib/util';
import { Card, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveEventAction } from './actions';

export function EventForm({ e, trainings, canNotify }: { e: Record<string, any> | null; trainings: { id: number; name: string }[]; canNotify: boolean }) {
  const f = e ?? {};
  return (
    <Card title={e ? 'Etkinliği düzenle' : 'Yeni etkinlik'} id="event-form">
      <form action={saveEventAction} className="form form-grid">
        <Hidden id={f.id ?? 0} />
        <label className="span-2">Başlık *<input name="title" required maxLength={200} defaultValue={f.title ?? ''} /></label>
        <label>Tür<select name="category" defaultValue={f.category ?? 'egitim'}>{Object.entries(EVENT_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Yer<input name="location" maxLength={200} defaultValue={f.location ?? ''} /></label>
        <label>Tarih *<input type="date" name="date" required defaultValue={f.start_at?.slice(0, 10) ?? ''} /></label>
        <label>Bitiş tarihi (çok günlü ise)<input type="date" name="end_date" defaultValue={f.end_at?.slice(0, 10) ?? ''} /></label>
        <label>Başlangıç saati<input type="time" name="start_time" defaultValue={f.start_at?.slice(11, 16) ?? '19:00'} /></label>
        <label>Bitiş saati<input type="time" name="end_time" defaultValue={f.end_at?.slice(11, 16) ?? ''} /></label>
        <label className="check"><input type="checkbox" name="all_day" value="1" defaultChecked={!!f.all_day} /> Tüm gün</label>
        <label className="check"><input type="checkbox" name="rsvp_enabled" value="1" defaultChecked={f.rsvp_enabled ?? true} /> Üyeler katılım bildirebilsin</label>
        <label>Kontenjan (boş = sınırsız)<input type="number" name="capacity" min={1} defaultValue={f.capacity ?? ''} /></label>
        <label>Bağlı eğitim (katılanlara eğitim kaydı işlenir)<select name="training_id" defaultValue={f.training_id ?? ''}><option value="">—</option>{trainings.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label className="span-2">Açıklama<textarea name="description" rows={3} maxLength={3000} defaultValue={f.description ?? ''} /></label>
        {canNotify && <label className="check span-2"><input type="checkbox" name="notify" value="1" defaultChecked={!e} /> Aktif üyelere anlık bildirim gönder</label>}
        <Submit>💾 Kaydet</Submit>
      </form>
    </Card>
  );
}
