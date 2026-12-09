import { currentUser, has } from '@/lib/auth';
import { templateXlsx } from '@/lib/import';

export async function GET() {
  const u = await currentUser();
  if (!u || !has(u, 'members.import')) return new Response('Yetkisiz', { status: 403 });
  return new Response(new Uint8Array(await templateXlsx()), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="gondak-uye-sablonu.xlsx"', 'Cache-Control': 'no-store' },
  });
}
