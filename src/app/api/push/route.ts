import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ ok: false }, { status: 401 });
  // Basit CSRF önlemi: yalnızca aynı kökenden gelen istekler
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return Response.json({ ok: false }, { status: 403 });
  const b = await req.json().catch(() => null);
  const endpoint = String(b?.endpoint ?? ''), p256dh = String(b?.keys?.p256dh ?? ''), auth = String(b?.keys?.auth ?? '');
  if (!/^https:\/\/\S{10,1000}$/.test(endpoint) || !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,30}$/.test(auth))
    return Response.json({ ok: false }, { status: 400 });
  await sql`insert into push_subscriptions (member_id, endpoint, p256dh, auth, user_agent)
    values (${u.id}, ${endpoint}, ${p256dh}, ${auth}, ${(req.headers.get('user-agent') || '').slice(0, 255)})
    on conflict (endpoint) do update set member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth`;
  return Response.json({ ok: true });
}
