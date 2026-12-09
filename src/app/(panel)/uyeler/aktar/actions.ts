'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { enc, dec, blindIndex } from '@/lib/crypto';
import { parseXlsx, type ImportRow } from '@/lib/import';
import { MAX_UPLOAD } from '@/lib/storage';

export type PreviewState = { rows?: ImportRow[]; token?: string; error?: string; dupes?: number[] };

/** 1. adım: dosyayı oku ve önizleme döndür. Satırlar şifreli bir “bilet” içinde 2. adıma taşınır (sunucuda geçici kayıt tutulmaz). */
export async function previewImportAction(_prev: PreviewState, fd: FormData): Promise<PreviewState> {
  await requirePerm('members.import');
  const f = fd.get('file');
  if (!f || typeof f === 'string' || !f.size) return { error: 'Bir Excel dosyası seçin.' };
  if (f.size > MAX_UPLOAD) return { error: 'Dosya en fazla 10 MB olabilir.' };
  const buf = Buffer.from(await f.arrayBuffer());
  if (!(buf[0] === 0x50 && buf[1] === 0x4b)) return { error: 'Yalnızca .xlsx dosyası yüklenebilir (Excel’de “Farklı kaydet → Excel Çalışma Kitabı”).' };
  let rows: ImportRow[];
  try { rows = await parseXlsx(buf); } catch (e) { return { error: (e as Error).message || 'Dosya okunamadı.' }; }
  if (!rows.length) return { error: 'Dosyada üye satırı bulunamadı.' };
  const hashes = rows.filter((r) => r.tc).map((r) => blindIndex(String(r.tc)));
  const existing = new Set(hashes.length ? (await sql`select tc_hash from members where tc_hash = any(${hashes})`).map((x) => x.tc_hash) : []);
  const nos = rows.filter((r) => r.member_no).map((r) => String(r.member_no));
  const existingNo = new Set(nos.length ? (await sql`select member_no from members where member_no = any(${nos})`).map((x) => x.member_no) : []);
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.tc && (existing.has(blindIndex(String(r.tc))) || seen.has(String(r.tc)))) r._errors.push('Bu TC ile kayıtlı üye var');
    if (r.tc) seen.add(String(r.tc));
    if (r.member_no && existingNo.has(String(r.member_no))) r._errors.push('Üye no kullanımda');
  }
  const units = new Map((await sql`select id, name from units`).map((x) => [x.name.toLocaleLowerCase('tr'), x.name]));
  for (const r of rows) if (r.unit) { const k = String(r.unit).trim().toLocaleLowerCase('tr'); r.unit = units.get(k) ?? String(r.unit).trim().slice(0, 80); r._newUnit = !units.has(k); }
  const ok = rows.filter((r) => !r._errors.length);
  const token = ok.length ? enc(JSON.stringify({ at: Date.now(), rows: ok })) ?? undefined : undefined;
  // Önizlemede TC'nin yalnızca son 4 hanesi gösterilir
  return { rows: rows.map((r) => ({ ...r, tc: r.tc ? '•••••••' + String(r.tc).slice(-4) : null })), token };
}

export async function commitImportAction(fd: FormData) {
  const u = await requirePerm('members.import');
  let data: { at: number; rows: ImportRow[] };
  try { data = JSON.parse(dec(String(fd.get('token') ?? '')) ?? ''); } catch { redirect('/uyeler/aktar?err=' + encodeURIComponent('Önizleme geçersiz, dosyayı tekrar yükleyin.')); }
  if (Date.now() - data.at > 30 * 60 * 1000) redirect('/uyeler/aktar?err=' + encodeURIComponent('Önizlemenin süresi doldu, dosyayı tekrar yükleyin.'));
  let added = 0, skipped = 0;
  const unitIds = new Map((await sql`select id, name from units`).map((x) => [x.name.toLocaleLowerCase('tr'), x.id as number]));
  const unitId = async (name: unknown) => {
    const n = String(name ?? '').trim().slice(0, 80);
    if (!n) return null;
    const k = n.toLocaleLowerCase('tr');
    if (!unitIds.has(k)) unitIds.set(k, (await sql`insert into units (name, sort) values (${n}, 99) on conflict (name) do update set name = excluded.name returning id`)[0].id);
    return unitIds.get(k)!;
  };
  for (const r of data.rows) {
    const tc = r.tc ? String(r.tc) : null;
    const row = {
      first_name: String(r.first_name).slice(0, 80), last_name: String(r.last_name).slice(0, 80),
      tc_enc: tc ? enc(tc) : null, tc_hash: tc ? blindIndex(tc) : null,
      member_no: (r.member_no as string) || null, phone: (r.phone as string)?.slice(0, 30) || null, email: (r.email as string)?.slice(0, 150) || null,
      birth_date: r.birth_date || null, join_date: r.join_date || null, blood_type: r.blood_type || null,
      unit_id: await unitId(r.unit), status: r.status === 'pasif' ? 'pasif' : 'aktif', is_operational: !!r.is_operational,
      profession: (r.profession as string)?.slice(0, 120) || null, address: (r.address as string) || null,
      emergency_name: (r.emergency_name as string)?.slice(0, 120) || null, emergency_phone: (r.emergency_phone as string)?.slice(0, 30) || null,
      driving_license: (r.driving_license as string)?.slice(0, 40) || null,
    };
    try { await sql`insert into members ${sql(row as any)}`; added++; } catch { skipped++; }
  }
  await audit('members.import', 'member', null, `${added} eklendi, ${skipped} atlandı`);
  redirect('/uyeler?ok=' + encodeURIComponent(`${added} üye aktarıldı${skipped ? `, ${skipped} satır atlandı (tekrar eden kayıt)` : ''}.`));
}
