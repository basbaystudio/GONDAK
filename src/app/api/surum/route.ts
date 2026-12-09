export const dynamic = 'force-dynamic';

/** Şu an yayında olan sürüm. Açık sayfalar kendi sürümleriyle karşılaştırır. */
export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_BUILD_ID ?? '' }, { headers: { 'Cache-Control': 'no-store' } });
}
