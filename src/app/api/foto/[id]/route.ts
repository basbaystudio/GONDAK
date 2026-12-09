import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getFile } from '@/lib/storage';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  const id = Number((await params).id) || 0;
  // Fotoğraflar üye rehberinde herkese görünür
  if (!u) return new Response(null, { status: 403 });
  const [m] = await sql`select photo_key from members where id = ${id}`;
  const buf = m?.photo_key ? await getFile(m.photo_key) : null;
  if (!buf) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
}
