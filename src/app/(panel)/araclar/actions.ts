'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cleanDate, today } from '@/lib/util';
import { VEHICLE_STATUS } from './status';

const enc = encodeURIComponent;
const n = (v: FormDataEntryValue | null) => (String(v ?? '').trim() !== '' && !isNaN(Number(v)) ? Math.max(0, Math.round(Number(v))) : null);

export async function saveVehicleAction(fd: FormData) {
  await requirePerm('vehicles.manage');
  const id = Number(fd.get('id') || 0);
  const plate = String(fd.get('plate') ?? '').trim().toLocaleUpperCase('tr').slice(0, 20);
  if (!plate) redirect('/araclar?err=' + enc('Plaka zorunludur.'));
  const d = {
    plate, name: String(fd.get('name') ?? '').slice(0, 120) || null, model_year: n(fd.get('model_year')), km: n(fd.get('km')),
    status: VEHICLE_STATUS[String(fd.get('status'))] ? String(fd.get('status')) : 'hazir',
    inspection_expiry: cleanDate(fd.get('inspection_expiry')), insurance_expiry: cleanDate(fd.get('insurance_expiry')), kasko_expiry: cleanDate(fd.get('kasko_expiry')),
    next_service_date: cleanDate(fd.get('next_service_date')), next_service_km: n(fd.get('next_service_km')),
    notes: String(fd.get('notes') ?? '').slice(0, 2000) || null, updated_at: new Date().toISOString(),
  };
  let vid = id;
  if (id) await sql`update vehicles set ${sql(d)} where id = ${id}`;
  else vid = (await sql`insert into vehicles ${sql(d)} returning id`)[0].id;
  await audit(id ? 'vehicle.update' : 'vehicle.create', 'vehicle', vid, plate);
  redirect(`/araclar/${vid}?ok=` + enc('Araç kaydedildi.'));
}

export async function vehicleLogAction(fd: FormData) {
  const u = await requirePerm('vehicles.manage');
  const id = Number(fd.get('id'));
  const kind = ['kullanim', 'yakit', 'bakim', 'muayene', 'ariza', 'diger'].includes(String(fd.get('kind'))) ? String(fd.get('kind')) : 'diger';
  const km = n(fd.get('km'));
  // "1.250,50" veya "45,5" veya "45.5" → sayı
  const dec = (v: FormDataEntryValue | null) => {
    let t = String(v ?? '').trim().replace(/\s/g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    return t && !isNaN(Number(t)) && Number(t) >= 0 ? Number(t) : null;
  };
  const cost = dec(fd.get('cost'));
  const liters = kind === 'yakit' ? dec(fd.get('liters')) : null;
  if ((cost ?? 0) > 9999999) redirect(`/araclar/${id}?err=` + enc('Tutar çok büyük.'));
  if (liters !== null && liters > 99999) redirect(`/araclar/${id}?err=` + enc('Litre değeri çok büyük.'));
  await sql`insert into vehicle_log (vehicle_id, log_date, kind, km, cost, liters, note, actor_id) values (${id}, ${cleanDate(fd.get('log_date')) || today()}, ${kind}, ${km},
    ${cost}, ${liters}, ${String(fd.get('note') ?? '').slice(0, 300) || null}, ${u.id})`;
  if (km) await sql`update vehicles set km = greatest(coalesce(km, 0), ${km}), updated_at = now() where id = ${id}`;
  redirect(`/araclar/${id}?ok=` + enc('Kayıt eklendi.'));
}

export async function deleteVehicleAction(fd: FormData) {
  await requirePerm('vehicles.manage');
  const id = Number(fd.get('id'));
  await sql`delete from vehicles where id = ${id}`;
  await audit('vehicle.delete', 'vehicle', id);
  redirect('/araclar?ok=' + enc('Araç silindi.'));
}
