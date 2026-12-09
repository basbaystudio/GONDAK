import { currentUser } from '@/lib/auth';
import { getFile } from '@/lib/storage';
import { audit } from '@/lib/audit';

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const u = await currentUser();
  if (!u?.isAdmin) return new Response('Yetkisiz', { status: 403 });
  const name = decodeURIComponent((await params).name);
  if (!/^gondak-[\d-]+\.json\.gz$/.test(name)) return new Response('Geçersiz', { status: 400 });
  const buf = await getFile(`backups/${name}`);
  if (!buf) return new Response('Bulunamadı', { status: 404 });
  await audit('backup.download', 'system', null, name);
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } });
}
