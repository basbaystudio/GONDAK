import { IG_ACCOUNT, type IgPost } from '@/lib/instagram';
import { Card } from './ui';
import { Submit } from './client';
import { saveIgPostsAction } from '@/app/(panel)/instagram-actions';
import { IgImg } from './instagram-img';

/** Ana sayfada derneğin Instagram paylaşımları (yönetimin eklediği gönderi bağlantılarından) */
export function InstagramCard({ posts, canEdit }: { posts: IgPost[]; canEdit: boolean }) {
  if (!posts.length && !canEdit) return null;
  const follow = <a className="btn btn-sm btn-ig" href={`https://www.instagram.com/${IG_ACCOUNT}/`} target="_blank" rel="noopener noreferrer">📸 @{IG_ACCOUNT} takip et</a>;
  return (
    <Card title="📸 Derneğimizden paylaşımlar" actions={follow} id="instagram">
      {posts.length ? (
        <div className="ig-grid">
          {posts.slice(0, 9).map((p) => (
            <a key={p.code} className="ig-tile" href={`https://www.instagram.com/${p.type}/${p.code}/`} target="_blank" rel="noopener noreferrer" aria-label="Instagram paylaşımını aç">
              <IgImg code={p.code} />
              {p.type === 'reel' && <span className="ig-reel" aria-hidden="true">▶</span>}
            </a>
          ))}
        </div>
      ) : <p className="muted small">Henüz paylaşım eklenmedi.</p>}
      {canEdit && (
        <details className="add-box">
          <summary className="btn btn-sm">✏️ Gösterilecek paylaşımları seç</summary>
          <form action={saveIgPostsAction} className="form">
            <p className="muted small">Instagram'da paylaşımı açın → <b>⋯</b> veya <b>Paylaş</b> → <b>Bağlantıyı kopyala</b>. Bağlantıları alt alta yapıştırın (en yenisi en üstte). İlk 9 tanesi ana sayfada 3'lü ızgara olarak görünür.</p>
            <label>Paylaşım bağlantıları<textarea name="links" rows={6} defaultValue={posts.map((p) => `https://www.instagram.com/${p.type}/${p.code}/`).join('\n')} placeholder={`https://www.instagram.com/p/.../\nhttps://www.instagram.com/reel/.../`} /></label>
            <Submit>💾 Kaydet</Submit>
          </form>
        </details>
      )}
    </Card>
  );
}
