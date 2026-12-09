import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getFile } from '@/lib/storage';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response(null, { status: 403 });
  const [t] = await sql`select badge_key from trainings where id = ${Number((await params).id) || 0}`;
  const buf = t?.badge_key ? await getFile(t.badge_key) : null;
  if (!buf) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=604800, immutable' } });
}
