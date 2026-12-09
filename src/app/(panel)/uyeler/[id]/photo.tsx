'use client';
import { useRef, useState } from 'react';
import { photoAction } from '../actions';

/** Fotoğrafın üzerine tıklayınca dosya/kamera açılır, seçilince hemen yüklenir */
export function PhotoEditor({ id, hasPhoto, children }: { id: number; hasPhoto: boolean; children: React.ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form ref={form} action={photoAction} className={`photo-edit ${busy ? 'busy' : ''}`}>
      <input type="hidden" name="id" value={id} />
      <label title={hasPhoto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}>
        {children}
        <span className="photo-cta">{busy ? 'Yükleniyor…' : hasPhoto ? '📷 Değiştir' : '📷 Fotoğraf ekle'}</span>
        <input type="file" name="photo" accept="image/*" hidden onChange={(e) => { if (e.target.files?.length) { setBusy(true); form.current?.requestSubmit(); } }} />
      </label>
      {hasPhoto && !busy && (
        <button type="submit" name="remove" value="1" className="photo-remove" formNoValidate onClick={(e) => { if (!confirm('Fotoğraf kaldırılsın mı?')) e.preventDefault(); }}>Kaldır</button>
      )}
    </form>
  );
}
