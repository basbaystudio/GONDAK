import { currentUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { audit } from '@/lib/audit';
import { today, addMonths, fmtDate } from '@/lib/util';
import { ExcelJS, addSheet, xlsxResponse, xDate, DATE_FMT } from '@/lib/xlsx';

/** Toplantı yoklaması: ?period=3m | year | all (sayfadaki filtreyle aynı) */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !has(u, 'attendance.manage')) return new Response('Yetkisiz', { status: 403 });
  const period = new URL(req.url).searchParams.get('period') ?? 'year';
  const since = period === '3m' ? addMonths(today(), -3) : period === 'all' ? '1900-01-01' : today().slice(0, 4) + '-01-01';
  const meetings = await sql`select mt.*,
      (select count(*) filter (where present)::int from attendance a where a.meeting_id = mt.id) as p,
      (select count(*) filter (where not present and excused)::int from attendance a where a.meeting_id = mt.id) as e,
      (select count(*)::int from attendance a where a.meeting_id = mt.id) as t
    from meetings mt where meeting_date >= ${since} order by meeting_date, id`;
  const ids = meetings.map((m) => m.id as number);
  const att = ids.length ? await sql`select * from attendance where meeting_id in ${sql(ids)}` : [];
  const members = await sql`select id, first_name, last_name, status from members where not system_account
      and (status = 'aktif' or id in (select member_id from attendance where meeting_id = any(${ids}::int[]))) order by first_name, last_name`;
  const key = (mid: number, uid: number) => `${mid}:${uid}`;
  const rec = new Map(att.map((a) => [key(a.meeting_id, a.member_id), a]));

  const wb = new ExcelJS.Workbook();
  // 1) Üye bazında özet
  addSheet(wb, 'Üye özeti', [
    { header: 'Ad Soyad', key: 'name', width: 24 },
    { header: 'Durum', key: 'status', width: 9 },
    { header: 'Geldi', key: 'came', width: 8 },
    { header: 'Mazeretli', key: 'exc', width: 10 },
    { header: 'Gelmedi', key: 'miss', width: 9 },
    { header: 'Katılım oranı', key: 'rate', width: 13, fmt: '0%' },
  ], members.map((m) => {
    let came = 0, exc = 0, miss = 0;
    for (const mid of ids) {
      const a = rec.get(key(mid, m.id));
      if (!a) continue;
      if (a.present) came++; else if (a.excused) exc++; else miss++;
    }
    const total = came + exc + miss;
    return { name: `${m.first_name} ${m.last_name}`, status: m.status === 'aktif' ? 'Aktif' : 'Pasif', came, exc, miss, rate: total ? came / total : null };
  }).sort((a, b) => b.came - a.came || a.name.localeCompare(b.name, 'tr')));

  // 2) Toplantı listesi
  addSheet(wb, 'Toplantılar', [
    { header: 'Tarih', key: 'd', width: 12, fmt: DATE_FMT },
    { header: 'Başlık', key: 'title', width: 24 },
    { header: 'Yer', key: 'loc', width: 18 },
    { header: 'Gelen', key: 'p', width: 8 },
    { header: 'Mazeretli', key: 'e', width: 10 },
    { header: 'Gelmeyen', key: 'n', width: 10 },
    { header: 'Not', key: 'notes', width: 40 },
  ], meetings.map((m) => ({ d: xDate(m.meeting_date), title: m.title, loc: m.location, p: m.p, e: m.e, n: m.t - m.p - m.e, notes: m.notes })),
  { title: 'TOPLAM', p: meetings.reduce((s, m) => s + m.p, 0) });

  // 3) Kim hangi toplantıya geldi (tablo)
  const cols = [{ header: 'Ad Soyad', key: 'name', width: 24 }, ...meetings.map((m) => ({ header: fmtDate(m.meeting_date), key: 'm' + m.id, width: 11 })), { header: 'Toplam geldi', key: 'sum', width: 12 }];
  const ws = addSheet(wb, 'Yoklama tablosu', cols, members.map((m) => {
    const r: Record<string, unknown> = { name: `${m.first_name} ${m.last_name}` };
    let sum = 0;
    for (const mid of ids) {
      const a = rec.get(key(mid, m.id));
      r['m' + mid] = !a ? '' : a.present ? '✓' : a.excused ? 'Mazeretli' : '✗';
      if (a?.present) sum++;
    }
    r.sum = sum;
    return r;
  }));
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];
  for (let c = 2; c <= ids.length + 1; c++) ws.getColumn(c).alignment = { horizontal: 'center' };
  ws.addRow([]);
  ws.addRow(['✓ = geldi, ✗ = gelmedi, Mazeretli = haber vererek gelmedi, boş = o tarihte listede yoktu']).font = { italic: true, color: { argb: 'FF666666' } };

  await audit('export.attendance', 'meeting', null, `${meetings.length} toplantı`);
  const label = period === '3m' ? 'son-3-ay' : period === 'all' ? 'tumu' : today().slice(0, 4);
  return xlsxResponse(wb, `gondak-yoklama-${label}.xlsx`);
}
