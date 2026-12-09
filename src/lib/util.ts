export const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

export const BLOOD_TYPES = ['0 Rh+', '0 Rh-', 'A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-'];

export const DOC_CATEGORIES: Record<string, string> = {
  kimlik: 'Kimlik / Nüfus', sertifika: 'Eğitim Sertifikası', ilkyardim: 'İlk Yardım Belgesi', telsiz: 'Telsiz Belgesi',
  afad: 'AFAD Akreditasyon', saglik: 'Sağlık Raporu', sozlesme: 'Sözleşme', feragatname: 'Feragatname', diger: 'Diğer',
};

export const EVENT_CATS: Record<string, string> = {
  egitim: 'Eğitim', tatbikat: 'Tatbikat', toplanti: 'Toplantı', operasyon: 'Operasyon / Görev', sosyal: 'Sosyal / Tanıtım', diger: 'Diğer',
};

export const AVAILABILITY: Record<string, string> = {
  musait: 'Müsait', mesgul: 'Kısıtlı müsait', sehir_disi: 'Şehir dışında', hasta: 'Hasta / Sağlık sorunu', izinli: 'İzinli',
};

export const OP_KINDS: Record<string, string> = {
  operasyon: 'Operasyon', arama: 'Arama', tatbikat: 'Tatbikat', egitim: 'Eğitim', nobet: 'Nöbet / Hazır bekleme', sosyal: 'Sosyal sorumluluk', diger: 'Diğer',
};

export const ITEM_STATUS: Record<string, string> = { saglam: 'Sağlam', bakimda: 'Bakımda', arizali: 'Arızalı', kayip: 'Kayıp', hurda: 'Hurda' };

export const TR_MONTHS = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** İstanbul saatine göre bugün (YYYY-MM-DD) */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
}

export function nowLocal(): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value;
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}:${g('second')}`;
}

export function addDays(d: string, n: number): string {
  const x = new Date(d.slice(0, 10) + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

export function addMonths(d: string, n: number): string {
  const x = new Date(d.slice(0, 10) + 'T00:00:00Z');
  x.setUTCMonth(x.getUTCMonth() + n);
  return x.toISOString().slice(0, 10);
}

export function fmtDate(d?: string | null): string {
  if (!d) return '—';
  const [y, m, day] = d.slice(0, 10).split('-');
  return `${day}.${m}.${y}`;
}

export function fmtDateTime(d?: string | null): string {
  if (!d) return '—';
  const s = d.replace('T', ' ');
  // timestamptz -> İstanbul saatine çevir
  if (/[+-]\d\d(:?\d\d)?$|Z$/.test(s)) {
    const dt = new Date(d);
    const p = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(dt);
    return p.replace(',', '');
  }
  return `${fmtDate(s)} ${s.slice(11, 16)}`;
}

export function daysUntil(d?: string | null): number | null {
  if (!d) return null;
  const a = Date.parse(today() + 'T00:00:00Z'), b = Date.parse(d.slice(0, 10) + 'T00:00:00Z');
  return Number.isNaN(b) ? null : Math.round((b - a) / 864e5);
}

export const WARN_DAYS = 60;

export function cleanDate(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
}

export function validTC(tc: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tc)) return false;
  const d = tc.split('').map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const d10 = (((odd * 7 - even) % 10) + 10) % 10;
  if (d10 !== d[9]) return false;
  return d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

export function slugUsername(first: string, last: string): string {
  const map: Record<string, string> = { ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', I: 'i', İ: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u' };
  const s = (first + '.' + last).replace(/[çÇğĞıIİöÖşŞüÜ]/g, (c) => map[c] ?? c).toLowerCase().replace(/[^a-z0-9.]+/g, '');
  return s.replace(/^\.+|\.+$/g, '') || 'uye';
}

export function humanSize(b: number): string {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return Math.round(b / 1024) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}

export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(p) || !/\d/.test(p)) return 'Şifre en az bir harf ve bir rakam içermeli.';
  return null;
}

export function fullName(m: { first_name?: string; last_name?: string }): string {
  return `${m.first_name ?? ''} ${m.last_name ?? ''}`.trim();
}

export function trLower(s: string): string {
  return s.toLocaleLowerCase('tr');
}
