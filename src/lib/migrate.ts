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
    done = (async () => {
      try {
        const [r] = await sql`select value from app_settings where key = 'schema_version'`;
        if (r?.value === VERSION) return;
        await sql.unsafe(SCHEMA_SQL);
        await sql`insert into app_settings (key, value, updated_at) values ('schema_version', ${sql.json(VERSION)}, now())
          on conflict (key) do update set value = excluded.value, updated_at = now()`;
      } catch {
        done = null; // henüz kurulmamış ya da geçici hata: sonraki istekte tekrar dene
      }
    })();
  }
  return done;
}
