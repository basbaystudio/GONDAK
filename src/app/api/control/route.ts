import { getAppState, setAppState } from '@/lib/settings';
import { safeEqual } from '@/lib/crypto';

/**
 * Uzaktan aç/kapa (isteğe bağlı). Sunucudan sunucuya çağrılır:
 *   POST /api/control  Authorization: Bearer <CONTROL_TOKEN>  {"action":"status"|"enable"|"disable","message":"..."}
 */
export async function POST(req: Request) {
  const token = process.env.CONTROL_TOKEN || '';
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.length < 32 || !safeEqual(token, given)) {
    await new Promise((r) => setTimeout(r, 300));
    return Response.json({ ok: false, error: 'Yetkisiz' }, { status: 401 });
  }
  const b = await req.json().catch(() => ({}));
  const action = String(b.action ?? 'status');
  if (action === 'enable') return Response.json({ ok: true, ...(await setAppState(true, 'uzaktan')) });
  if (action === 'disable') return Response.json({ ok: true, ...(await setAppState(false, 'uzaktan', String(b.message ?? ''))) });
  if (action === 'status') return Response.json({ ok: true, ...(await getAppState()) });
  return Response.json({ ok: false, error: 'Geçersiz işlem' }, { status: 400 });
}
