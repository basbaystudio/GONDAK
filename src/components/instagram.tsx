import { IG_ACCOUNT, IG_MAX, type IgPost } from '@/lib/instagram';
import { BASE } from '@/lib/util';
import { Card } from './ui';
import { Submit } from './client';
import { saveIgPostsAction } from '@/app/(panel)/instagram-actions';
import { IgGrid } from './instagram-img';

/** Ana sayfada derneğin Instagram paylaşımları (yönetimin eklediği gönderi bağlantılarından) */
export function InstagramCard({ posts, canEdit }: { posts: IgPost[]; canEdit: boolean }) {
  if (!posts.length && !canEdit) return null;
  const follow = <a className="btn btn-sm btn-ig" href={`https://www.instagram.com/${IG_ACCOUNT}/`} target="_blank" rel="noopener noreferrer">📸 @{IG_ACCOUNT} takip et</a>;
  return (
    <Card title="📸 Derneğimizden paylaşımlar" actions={follow} id="instagram">
      {posts.length ? (
        <IgGrid posts={posts} sectionId="instagram" keepSection={canEdit} />
      ) : <p className="muted small">Henüz paylaşım eklenmedi.</p>}
      {canEdit && (
        <details className="add-box">
          <summary className="btn btn-sm">✏️ Gösterilecek paylaşımları seç</summary>
          <form action={saveIgPostsAction} className="form">
            <p className="muted small">En fazla {IG_MAX} paylaşım gösterilir. Her biri için Instagram'da paylaşımı açın → <b>Paylaş</b> → <b>Bağlantıyı kopyala</b> ve buraya yapıştırın; paylaşımın resmini (ekran görüntüsü olabilir) de seçin. Kaydedince eskiler silinir, yerine bunlar konur. Bir satırı boşaltırsanız o paylaşım kaldırılır.</p>
            {Array.from({ length: IG_MAX }, (_, i) => {
              const p = posts[i];
              return (
                <div key={i} className="ig-slot">
                  {p ? <img className="ig-slot-img" src={`${BASE}/api/ig/${p.code}?v=${p.v ?? 0}`} alt="" /> : <span className="ig-slot-img ig-slot-empty">{i + 1}</span>}
                  <div className="ig-slot-fields">
                    <input name={`link${i}`} defaultValue={p ? `https://www.instagram.com/${p.type}/${p.code}/` : ''} placeholder="https://www.instagram.com/p/..." inputMode="url" />
                    <input type="file" name={`img${i}`} accept="image/jpeg,image/png,image/webp" />
                  </div>
                </div>
              );
            })}
            <Submit>💾 Kaydet</Submit>
          </form>
        </details>
      )}
    </Card>
  );
}
