/** Haftalık müsaitlik planı. Anahtar: 1 = Pazartesi … 7 = Pazar */
export type DaySlot = { all?: boolean; from?: string; to?: string };
export type Schedule = Record<string, DaySlot>;

export const WEEKDAYS: [string, string, string][] = [
  ['1', 'Pazartesi', 'Pzt'], ['2', 'Salı', 'Sal'], ['3', 'Çarşamba', 'Çar'], ['4', 'Perşembe', 'Per'],
  ['5', 'Cuma', 'Cum'], ['6', 'Cumartesi', 'Cmt'], ['7', 'Pazar', 'Paz'],
];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function cleanSchedule(raw: unknown): Schedule {
  const out: Schedule = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k] of WEEKDAYS) {
    const d = (raw as Record<string, DaySlot>)[k];
    if (!d) continue;
    if (d.all) out[k] = { all: true };
    else if (HM.test(d.from ?? '') && HM.test(d.to ?? '') && d.from !== d.to) out[k] = { from: d.from, to: d.to };
  }
  return out;
}

const slotText = (d: DaySlot) => (d.all ? 'tüm gün' : `${d.from}–${d.to}`);

/** "Pzt–Cum 18:00–23:00 · Cmt tüm gün" biçiminde kısa özet (ardışık aynı günler birleştirilir) */
export function scheduleSummary(s: Schedule): string {
  const parts: string[] = [];
  let i = 0;
  while (i < 7) {
    const [k, , short] = WEEKDAYS[i];
    if (!s[k]) { i++; continue; }
    let j = i;
    while (j + 1 < 7 && s[WEEKDAYS[j + 1][0]] && slotText(s[WEEKDAYS[j + 1][0]]) === slotText(s[k])) j++;
    parts.push(`${j > i ? `${short}–${WEEKDAYS[j][2]}` : short} ${slotText(s[k])}`);
    i = j + 1;
  }
  return parts.join(' · ');
}

/** Plana göre verilen yerel zamanda (YYYY-MM-DD HH:MM) müsait mi? Plan boşsa null. Gece yarısını geçen aralıkları destekler. */
export function availableAt(s: Schedule, local: string): boolean | null {
  if (!Object.keys(s).length) return null;
  const day = ((new Date(local.slice(0, 10) + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
  const hm = local.slice(11, 16);
  const today = s[String(day)], yesterday = s[String(day === 1 ? 7 : day - 1)];
  if (today?.all) return true;
  if (today?.from && today.to) {
    if (today.from < today.to ? hm >= today.from && hm < today.to : hm >= today.from) return true;
  }
  if (yesterday?.from && yesterday.to && yesterday.from > yesterday.to && hm < yesterday.to) return true;
  return false;
}
