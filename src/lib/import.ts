import 'server-only';
import ExcelJS from 'exceljs';
import { BLOOD_TYPES, cleanDate, validTC } from './util';

/** Şablon sütunları — başlıklar Türkçe, sıraya bakılmaz, başlık adına göre eşlenir */
export const COLUMNS = [
  { key: 'first_name', label: 'Ad', req: true, ex: 'Ayşe' },
  { key: 'last_name', label: 'Soyad', req: true, ex: 'Yılmaz' },
  { key: 'tc', label: 'TC Kimlik No', ex: '' },
  { key: 'member_no', label: 'Üye No', ex: '12' },
  { key: 'phone', label: 'Telefon', ex: '0532 000 00 00' },
  { key: 'email', label: 'E-posta', ex: 'ayse@ornek.com' },
  { key: 'birth_date', label: 'Doğum Tarihi', ex: '15.04.1990' },
  { key: 'join_date', label: 'Katılım Tarihi', ex: '01.09.2015' },
  { key: 'blood_type', label: 'Kan Grubu', ex: 'A Rh+' },
  { key: 'unit', label: 'Birim', ex: 'Arama Kurtarma' },
  { key: 'status', label: 'Durum (aktif/pasif)', ex: 'aktif' },
  { key: 'is_operational', label: 'Operasyonel (evet/hayır)', ex: 'evet' },
  { key: 'profession', label: 'Meslek', ex: '' },
  { key: 'address', label: 'Adres', ex: '' },
  { key: 'emergency_name', label: 'Acil Durum Kişisi', ex: '' },
  { key: 'emergency_phone', label: 'Acil Durum Telefonu', ex: '' },
  { key: 'driving_license', label: 'Ehliyet Sınıfı', ex: 'B' },
] as const;

export type ImportRow = { _line: number; _errors: string[]; [k: string]: any };

export async function templateXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Üyeler');
  ws.columns = COLUMNS.map((c) => ({ header: c.label + ('req' in c && c.req ? ' *' : ''), key: c.key, width: Math.max(14, c.label.length + 4) }));
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFD400' } };
  ws.addRow(Object.fromEntries(COLUMNS.map((c) => [c.key, c.ex])));
  ws.getColumn('tc').numFmt = '@';
  ws.getColumn('phone').numFmt = '@';
  const info = wb.addWorksheet('Açıklama');
  info.addRows([['GÖNDAK üye aktarım şablonu'], [''], ['* işaretli sütunlar zorunludur. Örnek satırı silip kendi üyelerinizi yazın.'],
    ['Tarihler GG.AA.YYYY biçiminde yazılabilir.'], ['Birim adı paneldeki birimlerle eşleştirilir; olmayan birim aktarımda otomatik oluşturulur.'], [`Kan grubu: ${BLOOD_TYPES.join(', ')}`], ['TC Kimlik No varsa doğrulanır ve şifreli saklanır; aynı TC ile kayıtlı üye varsa satır atlanır.'],
    ['Sağlık bilgileri (ilaç, alerji) güvenlik nedeniyle Excel ile aktarılmaz; üye kartından girilir.']]);
  info.getColumn(1).width = 100;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const norm = (s: string) => s.toLocaleLowerCase('tr').replace(/\*/g, '').replace(/\s+/g, ' ').trim();

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('text' in v && typeof v.text === 'string') return v.text;
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
    if ('hyperlink' in v) return String((v as any).text ?? '');
    return '';
  }
  return String(v).trim();
}

function toDate(s: string): string | null | 'bad' {
  if (!s) return null;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s.slice(0, 10);
  return cleanDate(iso) ?? 'bad';
}

export async function parseXlsx(buf: Buffer): Promise<ImportRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('Dosyada sayfa bulunamadı.');
  const header = ws.getRow(1);
  const colMap = new Map<number, string>();
  header.eachCell((cell, col) => {
    const h = norm(cellText(cell.value));
    const c = h === 'ekip' ? COLUMNS.find((x) => x.key === 'unit') : COLUMNS.find((x) => norm(x.label) === h || norm(x.label.replace(/\s*\(.*\)/, '')) === h);
    if (c) colMap.set(col, c.key);
  });
  if (![...colMap.values()].includes('first_name') || ![...colMap.values()].includes('last_name')) throw new Error('“Ad” ve “Soyad” sütunları bulunamadı. Lütfen şablonu kullanın.');
  const rows: ImportRow[] = [];
  ws.eachRow((row, line) => {
    if (line === 1 || rows.length >= 2000) return;
    const r: ImportRow = { _line: line, _errors: [] };
    for (const [col, key] of colMap) r[key] = cellText(row.getCell(col).value).slice(0, 300);
    if (COLUMNS.every((c) => !r[c.key])) return;
    const e = r._errors;
    if (!r.first_name || !r.last_name) e.push('Ad/soyad eksik');
    const tc = String(r.tc ?? '').replace(/\D/g, '');
    r.tc = tc || null;
    if (tc && !validTC(tc)) e.push('TC geçersiz');
    for (const k of ['birth_date', 'join_date']) { const d = toDate(String(r[k] ?? '')); if (d === 'bad') { e.push(`${k === 'birth_date' ? 'Doğum' : 'Katılım'} tarihi okunamadı`); r[k] = null; } else r[k] = d; }
    const bt = String(r.blood_type ?? '').toLocaleUpperCase('tr').replace(/\s+/g, ' ').replace('RH', 'Rh').replace(/^O/, '0');
    const btFix = BLOOD_TYPES.find((b) => b.replace(/\s/g, '') === bt.replace(/\s/g, '').replace(/POZİTİF|POZITIF|\+$/, '+').replace(/NEGATİF|NEGATIF/, '-'));
    if (bt && !btFix) e.push('Kan grubu tanınmadı');
    r.blood_type = btFix ?? null;
    r.status = /pasif/i.test(String(r.status ?? '')) ? 'pasif' : 'aktif';
    r.is_operational = /^(evet|e|var|1|x|✓|true)$/i.test(String(r.is_operational ?? '').trim());
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email))) e.push('E-posta geçersiz');
    rows.push(r);
  });
  return rows;
}
