import { currentUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { audit } from '@/lib/audit';
import { today, OP_KINDS } from '@/lib/util';
import { ExcelJS, addSheet, xlsxResponse, xDateTime, DT_FMT } from '@/lib/xlsx';

/** Olaylar (görevler + acil çağrılar) ve katılımcı sayıları: ?yil=2026 */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !(has(u, 'members.view') || has(u, 'operations.manage'))) return new Response('Yetkisiz', { status: 403 });
  const year = Number(new URL(req.url).searchParams.get('yil')) || Number(today().slice(0, 4));
  const from = `${year}-01-01`, to = `${year + 1}-01-01`;
  const [ops, parts, calls] = await Promise.all([
    sql`select o.*, count(om.*)::int as people, coalesce(sum(om.hours), 0)::float as hours from operations o left join operation_members om on om.operation_id = o.id
      where o.start_at >= ${from} and o.start_at < ${to} group by o.id order by o.start_at`,
    sql`select o.title, o.start_at, m.first_name, m.last_name, om.task, om.hours from operation_members om join operations o on o.id = om.operation_id
      join members m on m.id = om.member_id where o.start_at >= ${from} and o.start_at < ${to} order by o.start_at, m.first_name, m.last_name`,
    sql`select c.*, count(r.*) filter (where r.response = 'geliyor')::int as go, count(r.*) filter (where r.response = 'gecikmeli')::int as late,
        count(r.*) filter (where r.response = 'gelemiyor')::int as no
      from callouts c left join callout_responses r on r.callout_id = c.id and r.member_id in (select id from members where not system_account)
      where c.created_at >= ${from}::timestamptz and c.created_at < ${to}::timestamptz group by c.id order by c.created_at`,
  ]);

  const wb = new ExcelJS.Workbook();
  addSheet(wb, 'Görevler', [
    { header: 'Başlangıç', key: 's', width: 16, fmt: DT_FMT },
    { header: 'Bitiş', key: 'e', width: 16, fmt: DT_FMT },
    { header: 'Görev / olay', key: 'title', width: 32 },
    { header: 'Tür', key: 'kind', width: 14 },
    { header: 'Yer', key: 'loc', width: 20 },
    { header: 'Katılan kişi', key: 'people', width: 12 },
    { header: 'Toplam gönüllü saati', key: 'hours', width: 14, fmt: '#,##0.0' },
  ], ops.map((o) => ({ s: xDateTime(o.start_at), e: xDateTime(o.end_at), title: o.title, kind: OP_KINDS[o.kind] ?? o.kind, loc: o.location, people: o.people, hours: o.hours })),
  { title: `TOPLAM (${ops.length} görev)`, people: ops.reduce((s, o) => s + o.people, 0), hours: ops.reduce((s, o) => s + o.hours, 0) });

  addSheet(wb, 'Görev katılımcıları', [
    { header: 'Tarih', key: 's', width: 16, fmt: DT_FMT },
    { header: 'Görev / olay', key: 'title', width: 32 },
    { header: 'Üye', key: 'name', width: 22 },
    { header: 'Görevi', key: 'task', width: 20 },
    { header: 'Saat', key: 'hours', width: 8, fmt: '#,##0.0' },
  ], parts.map((p) => ({ s: xDateTime(p.start_at), title: p.title, name: `${p.first_name} ${p.last_name}`, task: p.task, hours: p.hours })));

  addSheet(wb, 'Acil çağrılar', [
    { header: 'Tarih', key: 'd', width: 16, fmt: DT_FMT },
    { header: 'Çağrı', key: 'title', width: 32 },
    { header: 'Olay yeri', key: 'loc', width: 20 },
    { header: 'Durum', key: 'st', width: 9 },
    { header: 'Geliyorum', key: 'go', width: 11 },
    { header: 'Gecikmeli', key: 'late', width: 11 },
    { header: 'Gelemiyorum', key: 'no', width: 12 },
    { header: 'Toplam yanıt', key: 'all', width: 12 },
  ], calls.map((c) => ({ d: xDateTime(c.created_at), title: c.title, loc: c.location, st: c.status === 'acik' ? 'Açık' : 'Kapalı', go: c.go, late: c.late, no: c.no, all: c.go + c.late + c.no })),
  { title: `TOPLAM (${calls.length} çağrı)`, go: calls.reduce((s, c) => s + c.go, 0), late: calls.reduce((s, c) => s + c.late, 0), no: calls.reduce((s, c) => s + c.no, 0) });

  await audit('export.operations', 'operation', null, `${year}: ${ops.length} görev, ${calls.length} çağrı`);
  return xlsxResponse(wb, `gondak-olaylar-${year}.xlsx`);
}
