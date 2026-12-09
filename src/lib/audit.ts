import 'server-only';
import { sql } from './db';
import { currentUser, clientIp } from './auth';

export async function audit(action: string, entity = '', entityId: number | null = null, details = '') {
  try {
    const u = await currentUser();
    await sql`insert into audit_log (actor_id, action, entity, entity_id, details, ip)
      values (${u?.id ?? null}, ${action}, ${entity}, ${entityId}, ${details.slice(0, 1000)}, ${await clientIp()})`;
  } catch (e) {
    console.error('audit failed', e);
  }
}
