import 'server-only';
import { createHash } from 'node:crypto';
import { sql } from './db';
import { SCHEMA_SQL } from './schema';

const VERSION = createHash('sha256').update(SCHEMA_SQL).digest('hex').slice(0, 16);
let done: Promise<void> | null = null;

/**
 * Kurulu bir sistemde şema değiştiyse (yeni tablo/sütun) bir kez uygular.
 * SCHEMA_SQL tekrar çalıştırılabilir (create ... if not exists) olduğu için güvenlidir.
 */
export function ensureSchema(): Promise<void> {
  if (!done) {
    const run = (async () => {
      try {
        const [r] = await sql`select value from app_settings where key = 'schema_version'`;
        if (r?.value === VERSION) return;
        await sql.begin(async (tx) => {
          // Kilit beklemeye girerse uzun süre bekleme; sonraki istekte tekrar denenir.
          await tx`set local lock_timeout = '3s'`;
          await tx`set local statement_timeout = '15s'`;
          await tx.unsafe(SCHEMA_SQL);
          await tx`insert into app_settings (key, value, updated_at) values ('schema_version', ${tx.json(VERSION)}, now())
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
        });
      } catch (e) {
        console.error('ensureSchema', e);
        done = null; // henüz kurulmamış ya da geçici hata: sonraki istekte tekrar dene
      }
    })();
    done = run;
  }
  // Şema kontrolü hiçbir zaman sayfaları kilitlememeli: en fazla 3 sn bekle, sonra devam et.
  const current = done;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((r) => {
    timer = setTimeout(() => {
      if (done === current) done = null; // takıldıysa bir sonraki istek yeniden denesin
      r();
    }, 3000);
  });
  return Promise.race([current, limit]).finally(() => clearTimeout(timer));
}
