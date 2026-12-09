'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { saveTrainingAction } from './actions';

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary" disabled={pending}>{pending ? 'Kaydediliyor…' : label}</button>;
}

type T = { id?: number; name?: string; category?: string | null; description?: string | null; validity_months?: number | null; is_core?: boolean; is_active?: boolean; badge_url?: string | null };

/** Eğitim + rozet formu. Seçilen rozet görseli yüklemeden önce önizlenir. */
export function TrainingForm({ t, categories }: { t: T | null; categories: string[] }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const [name, setName] = useState(t?.name ?? '');
  const shown = remove ? null : preview ?? t?.badge_url ?? null;
  return (
    <form action={saveTrainingAction} className="form training-form">
      <input type="hidden" name="id" value={t?.id ?? 0} />
      <div className="badge-drop">
        <label className={`badge-preview ${shown ? 'has' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt="Rozet önizleme" /> : <span>Rozet<br />görseli<br /><b>+ Seç</b></span>}
          <input type="file" name="badge" accept="image/png,image/webp,image/jpeg,image/svg+xml" hidden
            onChange={(e) => { const f = e.target.files?.[0]; setRemove(false); setPreview(f ? URL.createObjectURL(f) : null); }} />
        </label>
        <div className="small muted">
          <b className="ink">{name || 'Eğitim adı'}</b><br />
          Rozetin altında bu ad yazar.<br />PNG veya SVG, <b>şeffaf arka plan</b> ve kare görsel önerilir. Kenar boşlukları otomatik kırpılır.
          {(t?.badge_url || preview) && <><br /><label className="check"><input type="checkbox" name="badge_remove" value="1" checked={remove} onChange={(e) => setRemove(e.target.checked)} /> Rozeti kaldır</label></>}
        </div>
      </div>
      <label>Eğitim adı *<input name="name" required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Kentsel Arama Kurtarma" /></label>
      <div className="form-grid">
        <label>Kategori<input name="category" maxLength={80} defaultValue={t?.category ?? ''} list="tr-cats" placeholder="Örn. Arama Kurtarma" /></label>
        <datalist id="tr-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <label>Geçerlilik süresi (ay)<input type="number" min={1} name="validity_months" defaultValue={t?.validity_months ?? ''} placeholder="Boş = süresiz" /></label>
      </div>
      <label>Açıklama<textarea name="description" rows={2} maxLength={2000} defaultValue={t?.description ?? ''} /></label>
      <label className="check"><input type="checkbox" name="is_core" value="1" defaultChecked={!!t?.is_core} /> Temel eğitim (her operasyonel üyede olmalı, matriste ayrıca izlenir)</label>
      {t?.id ? <label className="check"><input type="checkbox" name="is_active" value="1" defaultChecked={t.is_active !== false} /> Aktif (pasif eğitim yeni kayıtlarda seçilemez)</label> : null}
      <div className="actions"><Save label={t?.id ? 'Kaydet' : 'Eğitimi oluştur'} /><Link className="btn btn-ghost" href="/egitimler">Vazgeç</Link></div>
    </form>
  );
}
