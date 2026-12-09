import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Dosya deposu: canlıda Supabase Storage (özel / private bucket), yerelde disk.
 * Dosyalar hiçbir zaman herkese açık URL ile sunulmaz; uygulama yetki kontrolü yapıp kendisi iletir.
 */
const BUCKET = 'gondak';
const local = process.env.STORAGE_DRIVER === 'local' || !process.env.SUPABASE_URL;
const LOCAL_DIR = path.join(process.cwd(), '.local-storage');

let client: SupabaseClient | null = null;
function sb() {
  if (!client) client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  return client;
}

function safe(key: string) {
  if (!/^[a-z0-9/_.-]+$/i.test(key) || key.includes('..')) throw new Error('Geçersiz dosya anahtarı');
  return key;
}

export async function ensureBucket() {
  if (local) return fs.mkdir(LOCAL_DIR, { recursive: true });
  const { data } = await sb().storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await sb().storage.createBucket(BUCKET, { public: false, fileSizeLimit: 50 * 1024 * 1024 });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
}

export async function putFile(key: string, body: Buffer, mime: string) {
  safe(key);
  if (local) {
    const p = path.join(LOCAL_DIR, key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
    return;
  }
  const { error } = await sb().storage.from(BUCKET).upload(key, body, { contentType: mime, upsert: true });
  if (error) throw new Error('Dosya yüklenemedi: ' + error.message);
}

export async function getFile(key: string): Promise<Buffer | null> {
  safe(key);
  if (local) {
    try { return await fs.readFile(path.join(LOCAL_DIR, key)); } catch { return null; }
  }
  const { data, error } = await sb().storage.from(BUCKET).download(key);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFile(key?: string | null) {
  if (!key) return;
  safe(key);
  if (local) { await fs.rm(path.join(LOCAL_DIR, key), { force: true }); return; }
  await sb().storage.from(BUCKET).remove([key]);
}

export async function listFiles(prefix: string): Promise<{ name: string; size: number; created_at: string }[]> {
  if (local) {
    try {
      const dir = path.join(LOCAL_DIR, prefix);
      const names = await fs.readdir(dir);
      return Promise.all(names.map(async (n) => {
        const st = await fs.stat(path.join(dir, n));
        return { name: n, size: st.size, created_at: st.mtime.toISOString() };
      }));
    } catch { return []; }
  }
  const { data } = await sb().storage.from(BUCKET).list(prefix, { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  return (data ?? []).filter((f) => f.id).map((f) => ({ name: f.name, size: (f.metadata as any)?.size ?? 0, created_at: f.created_at ?? '' }));
}

export const ALLOWED_MIME: Record<string, string> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};
export const MAX_UPLOAD = 10 * 1024 * 1024;

/** Dosya imzasından (magic bytes) gerçek türü tespit eder; tarayıcının bildirdiği türe güvenmez */
export function sniffMime(b: Buffer): string | null {
  const h = b.subarray(0, 12);
  if (h.subarray(0, 4).toString('latin1') === '%PDF') return 'application/pdf';
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'image/jpeg';
  if (h.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (h.subarray(0, 4).toString('latin1') === 'RIFF' && h.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (h.subarray(4, 12).toString('latin1').startsWith('ftyphei') || h.subarray(4, 12).toString('latin1').startsWith('ftypmif')) return 'image/heic';
  if (h.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return 'application/msword';
  if (h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return null;
}

export async function readUpload(f: FormDataEntryValue | null): Promise<{ buf: Buffer; mime: string; name: string } | { error: string } | null> {
  if (!f || typeof f === 'string' || f.size === 0) return null;
  if (f.size > MAX_UPLOAD) return { error: 'Dosya en fazla 10 MB olabilir.' };
  const buf = Buffer.from(await f.arrayBuffer());
  const mime = sniffMime(buf);
  if (!mime || !ALLOWED_MIME[mime]) return { error: 'Bu dosya türü desteklenmiyor (PDF, JPG, PNG, WEBP, HEIC, DOC/DOCX).' };
  const name = (f.name || 'dosya').replace(/[^\p{L}\p{N}._ -]+/gu, '_').slice(0, 200);
  return { buf, mime, name };
}
