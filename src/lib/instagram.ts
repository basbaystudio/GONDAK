import 'server-only';
import { getSetting } from './settings';
import { getFile, putFile, sniffMime } from './storage';

export const IG_ACCOUNT = 'gondak1999';
export type IgPost = { code: string; type: 'p' | 'reel' };
export const IG_CODE = /^[A-Za-z0-9_-]{5,40}$/;

/** "https://www.instagram.com/p/ABC123/?igsh=..." → { code: 'ABC123', type: 'p' } */
export function parseIgUrl(s: string): IgPost | null {
  const m = s.trim().match(/instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
  if (!m) return null;
  return { code: m[2], type: m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel' };
}

export const getIgPosts = () => getSetting<IgPost[]>('instagram_posts', []);

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const unesc = (s: string) => s.replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&');

async function get(url: string, ms = 7000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(ms), cache: 'no-store' });
  if (!r.ok) throw new Error(`${url.split('?')[0]} → ${r.status}`);
  return r;
}

/** Paylaşımın kapak görselini Instagram'ın herkese açık gömme sayfasından alır ve depoya kaydeder (bir kez). */
export async function igCover(code: string): Promise<Buffer | null> {
  if (!IG_CODE.test(code)) return null;
  const key = `instagram/${code}.jpg`;
  const cached = await getFile(key);
  if (cached) return cached;
  const candidates: string[] = [];
  try {
    const html = await (await get(`https://www.instagram.com/p/${code}/embed/captioned/`)).text();
    for (const re of [/class="EmbeddedMediaImage"[^>]*?src="([^"]+)"/, /"display_url"\s*:\s*"([^"]+)"/, /"thumbnail_src"\s*:\s*"([^"]+)"/, /<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*src="([^"]+)"/, /property="og:image" content="([^"]+)"/])
      { const m = html.match(re); if (m) candidates.push(unesc(m[1])); }
  } catch (e) { console.error('ig embed', code, (e as Error).message); }
  candidates.push(`https://www.instagram.com/p/${code}/media/?size=l`);
  for (const u of candidates) {
    try {
      const buf = Buffer.from(await (await get(u)).arrayBuffer());
      const mime = sniffMime(buf);
      if (mime && mime.startsWith('image/') && mime !== 'image/heic' && buf.length > 2000) { await putFile(key, buf, mime); return buf; }
    } catch (e) { console.error('ig img', code, (e as Error).message); }
  }
  return null;
}
