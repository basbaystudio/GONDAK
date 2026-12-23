import { currentUser } from '@/lib/auth';
import { igCover, IG_CODE } from '@/lib/instagram';
import { sniffMime } from '@/lib/storage';

export const maxDuration = 10;

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!(await currentUser())) return new Response(null, { status: 403 });
  const code = (await params).code;
  if (!IG_CODE.test(code)) return new Response(null, { status: 404 });
  const buf = await igCover(code);
  if (!buf) return new Response(null, { status: 404, headers: { 'Cache-Control': 'private, max-age=86400' } });
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': sniffMime(buf) ?? 'image/jpeg', 'Cache-Control': 'private, max-age=604800, immutable' } });
}
