import 'server-only';
import { sql } from './db';
import { pushToMembers } from './push';
import { BASE, fmtDate, today, addDays } from './util';
import { upcomingBirthdays } from './birthdays';

/** Hatırlatma günleri: 30 gün kala, 7 gün kala ve son gün (her gün aynı bildirimi atmamak için) */
const MARKS = [30, 7, 0];

async function membersWithPerm(perm: string): Promise<number[]> {
  const rows = await sql`select distinct m.id from members m join member_roles mr on mr.member_id = m.id join roles r on r.id = mr.role_id
    where m.login_enabled and m.status = 'aktif' and (r.is_system or r.permissions ? ${perm})`;
  return rows.map((r) => r.id);
}

const when = (d: string) => { const n = Math.round((Date.parse(d) - Date.parse(today())) / 86400000); return n === 0 ? 'bugün sona eriyor' : `${n} gün sonra (${fmtDate(d)}) sona eriyor`; };

export async function runReminders() {
  const dates = MARKS.map((n) => addDays(today(), n));
  let sent = 0;
  const personal = await sql`
    select m.id, 'Belge: ' || d.title as what, d.expiry_date as d from documents d join members m on m.id = d.member_id where d.expiry_date = any(${dates}::date[]) and m.status = 'aktif'
    union all select m.id, 'Eğitim: ' || t.name, mt.expiry_date from member_trainings mt join trainings t on t.id = mt.training_id join members m on m.id = mt.member_id
      where mt.expiry_date = any(${dates}::date[]) and m.status = 'aktif'
      and not exists (select 1 from member_trainings n where n.member_id = mt.member_id and n.training_id = mt.training_id and n.expiry_date > mt.expiry_date)
    union all select id, 'AFAD akreditasyonu', afad_expiry from members where afad_expiry = any(${dates}::date[]) and status = 'aktif'
    union all select id, 'İlk yardım belgesi', first_aid_expiry from members where first_aid_expiry = any(${dates}::date[]) and status = 'aktif'
    union all select id, 'Telsiz belgesi', radio_expiry from members where radio_expiry = any(${dates}::date[]) and status = 'aktif'`;
  for (const r of personal) {
    const res = await pushToMembers([r.id], '⏰ Süre hatırlatması', `${r.what} ${when(r.d)}. Yenilemeyi unutmayın.`, `${BASE}/profil`, { tag: `exp-${r.what}` });
    sent += res.ok;
  }
  const inv = await sql`select name, 'bakım' as k, next_maintenance as d from inventory_items where next_maintenance = any(${dates}::date[]) and status <> 'hurda'
    union all select name, 'son kullanma', expiry_date from inventory_items where expiry_date = any(${dates}::date[]) and status <> 'hurda'`;
  if (inv.length) {
    const ids = await membersWithPerm('inventory.manage');
    sent += (await pushToMembers(ids, '🧰 Malzeme hatırlatması', inv.slice(0, 5).map((i) => `${i.name}: ${i.k} ${when(i.d)}`).join('\n') + (inv.length > 5 ? `\n+${inv.length - 5} kalem daha` : ''), `${BASE}/envanter`)).ok;
  }
  const veh = await sql`select plate, 'muayene' as k, inspection_expiry as d from vehicles where inspection_expiry = any(${dates}::date[]) and status <> 'pasif'
    union all select plate, 'trafik sigortası', insurance_expiry from vehicles where insurance_expiry = any(${dates}::date[]) and status <> 'pasif'
    union all select plate, 'kasko', kasko_expiry from vehicles where kasko_expiry = any(${dates}::date[]) and status <> 'pasif'
    union all select plate, 'bakım', next_service_date from vehicles where next_service_date = any(${dates}::date[]) and status <> 'pasif'`;
  if (veh.length) {
    const ids = await membersWithPerm('vehicles.manage');
    sent += (await pushToMembers(ids, '🚙 Araç hatırlatması', veh.map((v) => `${v.plate}: ${v.k} ${when(v.d)}`).join('\n'), `${BASE}/araclar`)).ok;
  }
  // Yarınki etkinlikler: katılacağını bildirenlere hatırlat
  const tomorrow = addDays(today(), 1);
  const evs = await sql`select e.id, e.title, e.start_at, e.location, e.all_day, array_agg(r.member_id) as ids from events e join event_rsvps r on r.event_id = e.id and r.status = 'katilacak'
    where e.start_at >= ${tomorrow + ' 00:00:00'} and e.start_at <= ${tomorrow + ' 23:59:59'} group by e.id`;
  for (const e of evs) sent += (await pushToMembers(e.ids, '📅 Yarın: ' + e.title, `${e.all_day ? 'Tüm gün' : 'Saat ' + e.start_at.slice(11, 16)}${e.location ? ' · ' + e.location : ''}`, `${BASE}/takvim/${e.id}`)).ok;
  // Doğum günleri: üyeye kutlama, yönetim / sosyal medyaya WhatsApp ile kutlama hatırlatması
  const bdays = (await upcomingBirthdays(0));
  for (const b of bdays) sent += (await pushToMembers([b.id], `🎂 İyi ki doğdun ${b.first_name}!`, 'GÖNDAK ailesi olarak doğum gününü kutlarız. Nice sağlıklı ve mutlu yıllara! 💛', `${BASE}/`, { tag: 'bday' })).ok;
  if (bdays.length) {
    const ids = (await membersWithPerm('announcements.manage')).filter((i) => !bdays.some((b) => b.id === i));
    sent += (await pushToMembers(ids, '🎂 Bugün doğum günü', bdays.map((b) => `${b.first_name} ${b.last_name} (${b.age} yaş)`).join(', ') + '\nWhatsApp ile kutlamak için dokunun.', `${BASE}/#dogum-gunleri`, { tag: 'bday-admin' })).ok;
  }
  return { personal: personal.length, inventory: inv.length, vehicles: veh.length, events: evs.length, birthdays: bdays.length, sent };
}
