import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response('Yetkisiz', { status: 401 });
  const [e] = await sql`select * from events where id = ${Number((await params).id) || 0}`;
  if (!e) return new Response('Bulunamadı', { status: 404 });
  const fmt = (s: string) => s.replace(/[-:]/g, '').replace(' ', 'T').slice(0, 15);
  const esc = (s?: string | null) => (s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const end = e.end_at ?? e.start_at.slice(0, 11) + String(Math.min(23, Number(e.start_at.slice(11, 13)) + 2)).padStart(2, '0') + e.start_at.slice(13);
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GONDAK//Uye Paneli//TR', 'BEGIN:VEVENT',
    `UID:gondak-event-${e.id}@gondak`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=Europe/Istanbul:${fmt(e.start_at)}`, `DTEND;TZID=Europe/Istanbul:${fmt(end)}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.location)}`, `DESCRIPTION:${esc(e.description)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="gondak-etkinlik-${e.id}.ics"` } });
}
