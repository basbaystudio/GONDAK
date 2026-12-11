import { currentUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { audit } from '@/lib/audit';
import { today } from '@/lib/util';
import { ExcelJS, addSheet, xlsxResponse, xDate, DATE_FMT, TL_FMT, L_FMT } from '@/lib/xlsx';

/** Yakıt alımları: ?yil=2026 (tüm araçlar) ya da ?arac=3 (tek aracın tüm yakıt kayıtları) */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !has(u, 'vehicles.manage')) return new Response('Yetkisiz', { status: 403 });
  const q = new URL(req.url).searchParams;
  const vid = Number(q.get('arac')) || 0;
  const year = Number(q.get('yil')) || Number(today().slice(0, 4));
  const rows = vid
    ? await sql`select l.*, v.plate, v.name as vname, m.first_name, m.last_name from vehicle_log l join vehicles v on v.id = l.vehicle_id
        left join members m on m.id = l.actor_id where l.kind = 'yakit' and l.vehicle_id = ${vid} order by l.log_date, l.id`
    : await sql`select l.*, v.plate, v.name as vname, m.first_name, m.last_name from vehicle_log l join vehicles v on v.id = l.vehicle_id
        left join members m on m.id = l.actor_id where l.kind = 'yakit' and l.log_date >= ${`${year}-01-01`} and l.log_date < ${`${year + 1}-01-01`}
        order by l.log_date, l.id`;
  const sumL = rows.reduce((s, r) => s + (r.liters ?? 0), 0);
  const sumC = rows.reduce((s, r) => s + (r.cost ?? 0), 0);

  const wb = new ExcelJS.Workbook();
  addSheet(wb, 'Yakıt alımları', [
    { header: 'Tarih', key: 'd', width: 12, fmt: DATE_FMT },
    { header: 'Plaka', key: 'plate', width: 12 },
    { header: 'Araç', key: 'vname', width: 18 },
    { header: 'Km', key: 'km', width: 10, fmt: '#,##0' },
    { header: 'Litre', key: 'liters', width: 11, fmt: L_FMT },
    { header: 'Tutar', key: 'cost', width: 13, fmt: TL_FMT },
    { header: 'Litre fiyatı', key: 'ppl', width: 12, fmt: TL_FMT },
    { header: 'Not', key: 'note', width: 30 },
    { header: 'Kaydı giren', key: 'who', width: 18 },
  ], rows.map((r) => ({
    d: xDate(r.log_date), plate: r.plate, vname: r.vname, km: r.km, liters: r.liters, cost: r.cost,
    ppl: r.liters && r.cost ? Math.round((r.cost / r.liters) * 100) / 100 : null, note: r.note,
    who: r.first_name ? `${r.first_name} ${r.last_name}` : '',
  })), { plate: 'TOPLAM', liters: sumL, cost: sumC, ppl: sumL && sumC ? Math.round((sumC / sumL) * 100) / 100 : null });

  const per = new Map<string, { plate: string; n: number; l: number; c: number }>();
  for (const r of rows) {
    const p = per.get(r.plate) ?? { plate: r.plate, n: 0, l: 0, c: 0 };
    p.n++; p.l += r.liters ?? 0; p.c += r.cost ?? 0; per.set(r.plate, p);
  }
  addSheet(wb, 'Araç bazında özet', [
    { header: 'Plaka', key: 'plate', width: 12 },
    { header: 'Alım sayısı', key: 'n', width: 12 },
    { header: 'Toplam litre', key: 'l', width: 14, fmt: L_FMT },
    { header: 'Toplam tutar', key: 'c', width: 15, fmt: TL_FMT },
  ], [...per.values()], { plate: 'TOPLAM', n: rows.length, l: sumL, c: sumC });

  await audit('export.fuel', 'vehicle', vid || null, `${rows.length} kayıt`);
  const name = vid ? `gondak-yakit-${(rows[0]?.plate ?? 'arac').replace(/\s+/g, '')}-${today()}.xlsx` : `gondak-yakit-${year}.xlsx`;
  return xlsxResponse(wb, name);
}
