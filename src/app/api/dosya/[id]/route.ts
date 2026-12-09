import { currentUser, canViewDocs } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getFile } from '@/lib/storage';
import { audit } from '@/lib/audit';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new Response('Yetkisiz', { status: 401 });
  const [d] = await sql`select * from documents where id = ${Number((await params).id) || 0}`;
  if (!d || !canViewDocs(u, d.member_id)) return new Response('Bulunamadı', { status: 404 });
  const buf = await getFile(d.storage_key);
  if (!buf) return new Response('Dosya bulunamadı', { status: 404 });
  await audit('document.view', 'member', d.member_id, d.title);
  const inline = !new URL(req.url).searchParams.get('dl') && ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(d.mime);
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': d.mime,
      'Content-Length': String(buf.length),
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(d.original_name)}`,
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
