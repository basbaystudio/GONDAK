import 'server-only';
import crypto from 'node:crypto';

function key(): Buffer {
  const k = Buffer.from(process.env.APP_KEY || '', 'base64');
  if (k.length !== 32) throw new Error('APP_KEY geçersiz (32 baytlık base64 olmalı)');
  return k;
}

/** AES-256-GCM: "v1:" + base64(iv|tag|ciphertext) */
export function enc(plain?: string | null): string | null {
  if (!plain) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return 'v1:' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}

export function dec(cipher?: string | null): string | null {
  if (!cipher) return null;
  if (!cipher.startsWith('v1:')) return cipher;
  try {
    const raw = Buffer.from(cipher.slice(3), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** TC araması / tekillik için deterministik özet */
export function blindIndex(v: string): string {
  return crypto.createHmac('sha256', Buffer.concat([key(), Buffer.from('|tc')])).update(v).digest('hex');
}

export function sha256(v: string): string {
  return crypto.createHash('sha256').update(v).digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function randomPassword(len = 10): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(len), (b) => chars[b % chars.length]).join('');
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
