import 'server-only';
import { sql } from './db';
import { addDays, today } from './util';

/** Bugünden itibaren `days` gün içinde doğum günü olan aktif üyeler (29 Şubat doğumlular artık olmayan yıllarda 28 Şubat'ta) */
export async function upcomingBirthdays(days = 7) {
  const list: { id: number; first_name: string; last_name: string; phone: string | null; photo_key: string | null; birth_date: string; age: number; inDays: number }[] = [];
  const t = today(); const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const rows = await sql`select id, first_name, last_name, phone, photo_key, birth_date::text as birth_date from members
    where status = 'aktif' and birth_date is not null and not system_account`;
  for (let i = 0; i <= days; i++) {
    const d = addDays(t, i); const [y, mo, da] = d.split('-').map(Number);
    for (const r of rows) {
      const [by, bm, bd] = r.birth_date.split('-').map(Number);
      const match = (bm === mo && bd === da) || (bm === 2 && bd === 29 && !leap(y) && mo === 2 && da === 28);
      if (match) list.push({ ...r, age: y - by, inDays: i } as never);
    }
  }
  return list;
}

export const birthdayMessage = (first: string) =>
  `🎂 İyi ki doğdun ${first}!\n\nGÖNDAK ailesi olarak yeni yaşının sana sağlık, mutluluk ve huzur getirmesini diliyoruz. Gönüllülüğün ve emeğin için teşekkür ederiz. 💛🖤\n\nGönen Doğal Afetler Arama Kurtarma ve İlkyardım Derneği`;
