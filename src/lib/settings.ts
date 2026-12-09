import 'server-only';
import { sql } from './db';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const [r] = await sql`select value from app_settings where key = ${key}`;
    return r ? (r.value as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown) {
  await sql`insert into app_settings (key, value, updated_at) values (${key}, ${sql.json(value as any)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

export type AppState = { enabled: boolean; message: string; changed_at?: string; changed_by?: string };
export const getAppState = () => getSetting<AppState>('app_state', { enabled: true, message: '' });
export async function setAppState(enabled: boolean, by: string, message = '') {
  const s: AppState = { enabled, message: message.slice(0, 300), changed_at: new Date().toISOString(), changed_by: by.slice(0, 80) };
  await setSetting('app_state', s);
  return s;
}
