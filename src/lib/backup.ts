import 'server-only';
import { gzipSync } from 'node:zlib';
import { sql } from './db';
import { putFile, listFiles, deleteFile } from './storage';

const KEEP = 12;

/** Tüm tabloları JSON olarak dışa aktarır (şifreli alanlar şifreli kalır) ve depolamaya gzip'li kaydeder */
export async function makeBackup(reason: string) {
  const tables = (await sql`select tablename from pg_tables where schemaname = 'public' and tablename not in ('sessions', 'login_attempts') order by tablename`).map((r) => r.tablename as string);
  const data: Record<string, unknown[]> = {};
  for (const t of tables) data[t] = [...(await sql`select * from ${sql(t)}`)];
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const name = `gondak-${stamp}.json.gz`;
  const buf = gzipSync(Buffer.from(JSON.stringify({ app: 'gondak', version: 2, created_at: new Date().toISOString(), reason, tables: data })));
  await putFile(`backups/${name}`, buf, 'application/gzip');
  const all = (await listFiles('backups')).filter((f) => f.name.endsWith('.json.gz')).sort((a, b) => b.name.localeCompare(a.name));
  for (const old of all.slice(KEEP)) await deleteFile(`backups/${old.name}`);
  return { name, size: buf.length, tables: tables.length };
}

export async function listBackups() {
  return (await listFiles('backups')).filter((f) => f.name.endsWith('.json.gz')).sort((a, b) => b.name.localeCompare(a.name));
}
