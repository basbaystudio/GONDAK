import 'server-only';
import { getSetting } from './settings';
import { getFile } from './storage';

export const IG_ACCOUNT = 'gondak1999';
export const IG_MAX = 3;
export type IgPost = { code: string; type: 'p' | 'reel'; v?: number };
export const IG_CODE = /^[A-Za-z0-9_-]{5,40}$/;

/** "https://www.instagram.com/p/ABC123/?igsh=..." → { code: 'ABC123', type: 'p' } */
export function parseIgUrl(s: string): IgPost | null {
  const m = s.trim().match(/instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
  if (!m) return null;
  return { code: m[2], type: m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel' };
}

export const getIgPosts = async () => (await getSetting<IgPost[]>('instagram_posts', [])).slice(0, IG_MAX);

/**
 * Kapak görseli: yalnızca depoda varsa döner.
 * Instagram, sunucumuzdan resim çekilmesine izin vermiyor (404); her açılışta denemek
 * uzun süren istekler yüzünden veritabanı bağlantılarını tüketip siteyi düşürdü.
 */
export async function igCover(code: string): Promise<Buffer | null> {
  if (!IG_CODE.test(code)) return null;
  return getFile(`instagram/${code}.jpg`);
}
