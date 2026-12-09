import 'server-only';
import { sql } from './db';

export type Unit = { id: number; name: string; is_active: boolean };

/** Seçim listeleri için birimler (pasif birimler yalnızca seçili ise listelenir) */
export async function unitOptions(current?: number | null): Promise<Unit[]> {
  return (await sql`select id, name, is_active from units where is_active or id = ${current ?? 0} order by sort, name`) as unknown as Unit[];
}
