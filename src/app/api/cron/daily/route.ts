import { sql } from '@/lib/db';
import { safeEqual } from '@/lib/crypto';
import { runReminders } from '@/lib/reminders';
import { makeBackup } from '@/lib/backup';
import { setSetting } from '@/lib/settings';
import { today } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Vercel Cron her gün 06:00 UTC'de (09:00 TR) çağırır. Ücretsiz Supabase'in uykuya geçmesini de engeller. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response('Yetkisiz', { status: 401 });
  const out: Record<string, unknown> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try { out[name] = await fn(); } catch (e) { out[name] = { error: (e as Error).message }; console.error('cron', name, e); }
  };
  await step('cleanup', async () => {
    const s = await sql`delete from sessions where expires_at < now()`;
    const l = await sql`delete from login_attempts where created_at < now() - interval '7 days'`;
    const a = await sql`update members set availability = 'musait', availability_note = null, availability_until = null, availability_at = now()
      where availability <> 'musait' and availability_until is not null and availability_until < current_date`;
    const c = await sql`update callouts set status = 'kapali', closed_at = now() where status = 'acik' and created_at < now() - interval '3 days'`;
    return { sessions: s.count, attempts: l.count, availability_reset: a.count, callouts_closed: c.count };
  });
  await step('reminders', runReminders);
  const force = new URL(req.url).searchParams.get('backup') === '1';
  if (today().endsWith('-01') || force) await step('backup', () => makeBackup(force ? 'manuel (cron)' : 'aylık otomatik'));
  await setSetting('last_cron', { at: new Date().toISOString(), summary: JSON.stringify(out).slice(0, 400) });
  return Response.json({ ok: true, ...out });
}
