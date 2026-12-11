import 'server-only';
import ExcelJS from 'exceljs';

export type Col = { header: string; key: string; width?: number; fmt?: string };

/** Başlık satırı kalın + sarı, filtreli ve donmuş tek bir sayfa ekler. */
export function addSheet(wb: ExcelJS.Workbook, name: string, cols: Col[], rows: Record<string, unknown>[], total?: Record<string, unknown>) {
  const ws = wb.addWorksheet(name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 14, style: c.fmt ? { numFmt: c.fmt } : {} }));
  for (const r of rows) ws.addRow(r);
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFD400' } };
  head.alignment = { vertical: 'middle', wrapText: true };
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  if (total) {
    const t = ws.addRow(total);
    t.font = { bold: true };
    t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEEEEE' } };
  }
  return ws;
}

/** "2026-03-14" → Excel tarih hücresi (saat dilimi kayması olmadan). */
export const xDate = (d?: string | null) => (d ? new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))) : null);
/** "2026-03-14 18:30:00" → Excel tarih-saat hücresi. */
export const xDateTime = (d?: string | null) => (d ? new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +d.slice(11, 13) || 0, +d.slice(14, 16) || 0)) : null);

export async function xlsxResponse(wb: ExcelJS.Workbook, filename: string) {
  wb.creator = 'GÖNDAK Üye Paneli';
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export const DATE_FMT = 'dd.mm.yyyy';
export const DT_FMT = 'dd.mm.yyyy hh:mm';
export const TL_FMT = '#,##0.00 "₺"';
export const L_FMT = '#,##0.00 "L"';
export { ExcelJS };
