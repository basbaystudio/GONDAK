'use server';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { sql } from '@/lib/db';
import { requirePerm, requireUser, hashPassword } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { enc, blindIndex, randomPassword } from '@/lib/crypto';
import { putFile, deleteFile, readUpload } from '@/lib/storage';
import { cleanDate, validTC, BLOOD_TYPES, DOC_CATEGORIES, addMonths, passwordProblem } from '@/lib/util';
import { randomUUID } from 'node:crypto';
import { createInvite } from '@/lib/invite';

const s = (fd: FormData, k: string, max = 255) => String(fd.get(k) ?? '').trim().slice(0, max) || null;
const back = (id: number, q: Record<string, string>): never => redirect(`/uyeler/${id}?` + new URLSearchParams(q).toString());

export async function saveMemberAction(fd: FormData) {
  const u = await requirePerm('members.edit');
  const id = Number(fd.get('id') || 0);
  const sens = u.perms.has('members.sensitive');
  const errors: string[] = [];
  const d: Record<string, any> = {
    member_no: s(fd, 'member_no', 20),
    first_name: s(fd, 'first_name', 80) ?? '',
    last_name: s(fd, 'last_name', 80) ?? '',
    gender: ['Kadın', 'Erkek'].includes(String(fd.get('gender'))) ? String(fd.get('gender')) : null,
    phone: s(fd, 'phone', 30), email: s(fd, 'email', 150), profession: s(fd, 'profession', 120), driving_license: s(fd, 'driving_license', 40),
    join_date: cleanDate(fd.get('join_date')),
    status: fd.get('status') === 'pasif' ? 'pasif' : 'aktif',
    is_operational: !!fd.get('is_operational'),
    unit_id: Number(fd.get('unit_id')) || null,
    afad_accredited: !!fd.get('afad_accredited'), afad_no: s(fd, 'afad_no', 60), afad_date: cleanDate(fd.get('afad_date')), afad_expiry: cleanDate(fd.get('afad_expiry')),
    first_aid: !!fd.get('first_aid'), first_aid_no: s(fd, 'first_aid_no', 60), first_aid_expiry: cleanDate(fd.get('first_aid_expiry')),
    radio: !!fd.get('radio'), radio_class: s(fd, 'radio_class', 40), radio_callsign: s(fd, 'radio_callsign', 30), radio_no: s(fd, 'radio_no', 60), radio_expiry: cleanDate(fd.get('radio_expiry')),
    notes: s(fd, 'notes', 2000),
    updated_at: new Date().toISOString(),
  };
  if (!d.first_name || !d.last_name) errors.push('Ad ve soyad zorunludur.');
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) errors.push('E-posta adresi geçersiz.');
  if (d.member_no) {
    const [x] = await sql`select id from members where member_no = ${d.member_no} and id <> ${id}`;
    if (x) errors.push('Bu üye numarası başka bir üyede kayıtlı.');
  }
  if (sens) {
    const tc = String(fd.get('tc') ?? '').replace(/\D/g, '');
    if (tc && !validTC(tc)) errors.push('T.C. Kimlik No geçersiz.');
    d.tc_enc = tc ? enc(tc) : null;
    d.tc_hash = tc ? blindIndex(tc) : null;
    if (tc) {
      const [x] = await sql`select id from members where tc_hash = ${d.tc_hash} and id <> ${id}`;
      if (x) errors.push('Bu T.C. Kimlik No ile kayıtlı başka bir üye var.');
    }
    d.birth_date = cleanDate(fd.get('birth_date'));
    d.address = s(fd, 'address', 500);
    d.blood_type = BLOOD_TYPES.includes(String(fd.get('blood_type'))) ? String(fd.get('blood_type')) : null;
    d.medications_enc = enc(s(fd, 'medications', 1000));
    d.allergies_enc = enc(s(fd, 'allergies', 1000));
    d.health_notes_enc = enc(s(fd, 'health_notes', 1000));
    d.emergency_name = s(fd, 'emergency_name', 120);
    d.emergency_phone = s(fd, 'emergency_phone', 30);
    d.emergency_relation = s(fd, 'emergency_relation', 60);
  }
  const photo = await readUpload(fd.get('photo'));
  if (photo && 'error' in photo) errors.push('Fotoğraf: ' + photo.error);
  if (photo && !('error' in photo) && !photo.mime.startsWith('image/')) errors.push('Fotoğraf JPG, PNG veya WEBP olmalı.');

  if (errors.length) redirect((id ? `/uyeler/${id}/duzenle` : '/uyeler/yeni') + '?err=' + encodeURIComponent(errors.join(' ')));

  let mid = id;
  if (id) {
    await sql`update members set ${sql(d)} where id = ${id}`;
    await audit('member.update', 'member', id, `${d.first_name} ${d.last_name}`);
  } else {
    const [r] = await sql`insert into members ${sql(d)} returning id`;
    mid = r.id;
    await audit('member.create', 'member', mid, `${d.first_name} ${d.last_name}`);
  }

  const [cur] = await sql`select photo_key from members where id = ${mid}`;
  if (photo && !('error' in photo)) {
    try {
      const jpg = await sharp(photo.buf).rotate().resize(600, 600, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer();
      const key = `photos/m${mid}-${randomUUID().slice(0, 8)}.jpg`;
      await putFile(key, jpg, 'image/jpeg');
      await sql`update members set photo_key = ${key} where id = ${mid}`;
      await deleteFile(cur?.photo_key);
    } catch {
      back(mid, { err: 'Fotoğraf işlenemedi; farklı bir görsel deneyin.' });
    }
  } else if (fd.get('remove_photo') && cur?.photo_key) {
    await deleteFile(cur.photo_key);
    await sql`update members set photo_key = null where id = ${mid}`;
  }
  // Yeni üye: hesap yetkisi olan kişi eklediyse giriş linki hemen hazırlanır, kartta "WhatsApp ile gönder" çıkar
  if (!id && u.perms.has('accounts.manage') && d.status === 'aktif') {
    const token = await createInvite(mid, u.id);
    await audit('account.invite', 'member', mid);
    back(mid, { davet: enc(token)!, ok: 'Üye eklendi. Şimdi giriş linkini WhatsApp ile gönderin.' });
  }
  back(mid, { ok: id ? 'Değişiklikler kaydedildi.' : 'Üye eklendi.' });
}

/** Üyeye "şifreni oluştur" linki hazırlar; kartta WhatsApp butonu çıkar */
export async function inviteAction(fd: FormData) {
  const u = await requirePerm('accounts.manage');
  const id = Number(fd.get('id'));
  const [m] = await sql`select id, status, system_account from members where id = ${id}`;
  if (!m || m.system_account) back(id, { err: 'Üye bulunamadı.' });
  if (m.status !== 'aktif') back(id, { err: 'Pasif üyeye giriş linki gönderilemez. Önce üyeyi aktif yapın.' });
  const token = await createInvite(id, u.id);
  await audit('account.invite', 'member', id);
  back(id, { davet: enc(token)! });
}

export async function deleteMemberAction(fd: FormData) {
  const u = await requirePerm('members.delete');
  const id = Number(fd.get('id'));
  const [m] = await sql`select * from members where id = ${id}`;
  if (!m || m.system_account || id === u.id) back(id, { err: 'Bu kayıt silinemez.' });
  const docs = await sql`select storage_key from documents where member_id = ${id}`;
  for (const d of docs) await deleteFile(d.storage_key);
  await deleteFile(m.photo_key);
  await sql`delete from members where id = ${id}`;
  await audit('member.delete', 'member', id, `${m.first_name} ${m.last_name}`);
  redirect('/uyeler?ok=' + encodeURIComponent('Üye kaydı kalıcı olarak silindi.'));
}

async function storeDoc(memberId: number, up: { buf: Buffer; mime: string; name: string }, category: string, title: string, expiry: string | null, uid: number) {
  const ext = up.name.includes('.') ? up.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
  const key = `documents/m${memberId}/${randomUUID()}.${ext || 'bin'}`;
  await putFile(key, up.buf, up.mime);
  const [d] = await sql`insert into documents (member_id, category, title, storage_key, original_name, mime, size, expiry_date, uploaded_by)
    values (${memberId}, ${DOC_CATEGORIES[category] ? category : 'diger'}, ${(title || up.name).slice(0, 200)}, ${key}, ${up.name}, ${up.mime}, ${up.buf.length}, ${expiry}, ${uid}) returning id`;
  return d.id as number;
}

export async function trainingAction(fd: FormData) {
  const u = await requirePerm('trainings.manage');
  const mid = Number(fd.get('member_id'));
  if (fd.get('action') === 'delete') {
    await sql`delete from member_trainings where id = ${Number(fd.get('id'))} and member_id = ${mid}`;
    await audit('training.remove', 'member', mid);
    back(mid, { ok: 'Eğitim kaydı silindi.' });
  }
  if (fd.get('action') === 'bulk') {
    const ids = fd.getAll('training_ids').map(Number).filter((x) => x > 0);
    if (!ids.length) back(mid, { err: 'Hiç eğitim seçmediniz.' });
    const when = cleanDate(fd.get('completed_date'));
    const prov = s(fd, 'provider', 150);
    const rows = await sql`select t.* from trainings t where t.id in ${sql(ids)}
      and not exists (select 1 from member_trainings mt where mt.member_id = ${mid} and mt.training_id = t.id)`;
    for (const t of rows)
      await sql`insert into member_trainings (member_id, training_id, completed_date, expiry_date, provider, created_by)
        values (${mid}, ${t.id}, ${when}, ${when && t.validity_months ? addMonths(when, t.validity_months) : null}, ${prov}, ${u.id})`;
    await audit('training.add', 'member', mid, rows.map((t) => t.name).join(', '));
    back(mid, { ok: `${rows.length} eğitim eklendi.` });
  }
  const [tr] = await sql`select * from trainings where id = ${Number(fd.get('training_id'))}`;
  const done = cleanDate(fd.get('completed_date'));
  if (!tr || !done) back(mid, { err: 'Eğitim ve tamamlanma tarihi zorunlu.' });
  let exp = cleanDate(fd.get('expiry_date'));
  if (!exp && tr.validity_months) exp = addMonths(done!, tr.validity_months);
  const up = await readUpload(fd.get('file'));
  if (up && 'error' in up) back(mid, { err: up.error });
  const docId = up && !('error' in up) ? await storeDoc(mid, up, 'sertifika', `${tr.name} sertifikası`, exp, u.id) : null;
  await sql`insert into member_trainings (member_id, training_id, completed_date, expiry_date, provider, hours, certificate_no, document_id, notes, created_by)
    values (${mid}, ${tr.id}, ${done}, ${exp}, ${s(fd, 'provider', 150)}, ${fd.get('hours') ? Math.max(0, Number(fd.get('hours'))) : null}, ${s(fd, 'certificate_no', 80)}, ${docId}, ${s(fd, 'notes', 500)}, ${u.id})`;
  await audit('training.add', 'member', mid, tr.name);
  back(mid, { ok: 'Eğitim eklendi.' });
}

export async function documentAction(fd: FormData) {
  const u = await requirePerm('documents.manage');
  const mid = Number(fd.get('member_id'));
  if (fd.get('action') === 'delete') {
    const [d] = await sql`delete from documents where id = ${Number(fd.get('id'))} and member_id = ${mid} returning storage_key, title`;
    if (d) { await deleteFile(d.storage_key); await audit('document.delete', 'member', mid, d.title); }
    back(mid, { ok: 'Belge silindi.' });
  }
  const up = await readUpload(fd.get('file'));
  if (!up) back(mid, { err: 'Dosya seçilmedi.' });
  if ('error' in up!) back(mid, { err: (up as any).error });
  const title = s(fd, 'title', 200) ?? '';
  await storeDoc(mid, up as any, String(fd.get('category')), title, cleanDate(fd.get('expiry_date')), u.id);
  await audit('document.upload', 'member', mid, title || (up as any).name);
  back(mid, { ok: 'Belge yüklendi.' });
}

export async function agreementAction(fd: FormData) {
  const u = await requirePerm('documents.manage');
  const mid = Number(fd.get('member_id'));
  if (fd.get('action') === 'delete') {
    await sql`delete from member_agreements where id = ${Number(fd.get('id'))} and member_id = ${mid}`;
    await audit('agreement.unsign', 'member', mid);
    back(mid, { ok: 'İmza kaydı kaldırıldı.' });
  }
  const [a] = await sql`select * from agreements where id = ${Number(fd.get('agreement_id'))}`;
  const date = cleanDate(fd.get('signed_date'));
  if (!a || !date) back(mid, { err: 'Sözleşme ve imza tarihi zorunlu.' });
  const up = await readUpload(fd.get('file'));
  if (up && 'error' in up) back(mid, { err: up.error });
  const docId = up && !('error' in up) ? await storeDoc(mid, up, a.kind === 'feragatname' ? 'feragatname' : 'sozlesme', `${a.title}${a.version ? ' v' + a.version : ''} (imzalı)`, null, u.id) : null;
  await sql`insert into member_agreements (member_id, agreement_id, signed_date, document_id, notes, recorded_by)
    values (${mid}, ${a.id}, ${date}, ${docId}, ${s(fd, 'notes', 250)}, ${u.id}) on conflict (member_id, agreement_id) do nothing`;
  await audit('agreement.sign', 'member', mid, a.title);
  back(mid, { ok: 'İmza kaydı eklendi.' });
}

export async function accountAction(fd: FormData) {
  const me = await requireUser();
  const id = Number(fd.get('id'));
  const action = String(fd.get('action'));
  const to = (q: Record<string, string>): never => redirect(`/uyeler/${id}/hesap?` + new URLSearchParams(q).toString());
  const [target] = await sql`select m.*, exists (select 1 from member_roles mr join roles r on r.id = mr.role_id where mr.member_id = m.id and r.is_system) as is_admin from members m where m.id = ${id}`;
  if (!target) to({ err: 'Üye bulunamadı.' });
  if (target.is_admin && !me.isAdmin) to({ err: 'Sistem yöneticisi hesabını yalnızca yöneticiler düzenleyebilir.' });

  if (action === 'account' && me.perms.has('accounts.manage')) {
    const username = String(fd.get('username') ?? '').trim().toLowerCase();
    const enabled = !!fd.get('login_enabled');
    if (!/^[a-z0-9._-]{3,60}$/.test(username)) to({ err: 'Kullanıcı adı 3-60 karakter; küçük harf, rakam, nokta, tire.' });
    const [dup] = await sql`select id from members where username = ${username} and id <> ${id}`;
    if (dup) to({ err: 'Bu kullanıcı adı kullanılıyor.' });
    if (id === me.id && !enabled) to({ err: 'Kendi girişinizi kapatamazsınız.' });
    await sql`update members set username = ${username}, login_enabled = ${enabled}, updated_at = now() where id = ${id}`;
    if (!enabled) await sql`delete from sessions where member_id = ${id}`;
    await audit('account.update', 'member', id, `kullanıcı: ${username}, giriş: ${enabled ? 'açık' : 'kapalı'}`);
    if (!target.password_hash) {
      const pw = randomPassword();
      await sql`update members set password_hash = ${await hashPassword(pw)}, must_change_password = true where id = ${id}`;
      to({ cred: enc(pw)! });
    }
    to({ ok: 'Hesap bilgileri kaydedildi.' });
  }
  if (action === 'reset' && me.perms.has('accounts.manage')) {
    if (!target.username) to({ err: 'Önce kullanıcı adı tanımlayın.' });
    const custom = String(fd.get('password') ?? '');
    if (custom && passwordProblem(custom)) to({ err: passwordProblem(custom)! });
    const pw = custom || randomPassword();
    await sql`update members set password_hash = ${await hashPassword(pw)}, must_change_password = true, updated_at = now() where id = ${id}`;
    await sql`delete from sessions where member_id = ${id}`;
    await sql`delete from login_attempts where username = ${target.username}`;
    await audit('account.password_reset', 'member', id);
    to({ cred: enc(pw)! }); // URL'de/loglarda düz şifre görünmesin
  }
  if (action === 'roles' && me.perms.has('roles.manage')) {
    const ids = fd.getAll('roles').map(Number).filter(Boolean);
    const valid = await sql`select id, is_system, name from roles where id = any(${ids})`;
    const wantsAdmin = valid.some((r) => r.is_system);
    if (wantsAdmin && !me.isAdmin) to({ err: 'Sistem Yöneticisi rolünü yalnızca yöneticiler atayabilir.' });
    if (id === me.id && me.isAdmin && !wantsAdmin) to({ err: 'Kendi yönetici rolünüzü kaldıramazsınız.' });
    await sql.begin(async (tx) => {
      await tx`delete from member_roles where member_id = ${id}`;
      for (const r of valid) await tx`insert into member_roles (member_id, role_id) values (${id}, ${r.id})`;
    });
    await audit('account.roles', 'member', id, valid.map((r) => r.name).join(', ') || '-');
    to({ ok: 'Roller güncellendi.' });
  }
  to({ err: 'Bu işlem için yetkiniz yok.' });
}

/** Üye kartından hızlı fotoğraf ekleme / değiştirme / kaldırma (üye düzenleme yetkisi gerekir) */
export async function photoAction(fd: FormData) {
  await requirePerm('members.edit');
  const id = Number(fd.get('id'));
  const back2 = (q: string) => redirect(`/uyeler/${id}?${q}`);
  const [cur] = await sql`select photo_key, system_account from members where id = ${id}`;
  if (!cur || cur.system_account) redirect('/uyeler');
  if (fd.get('remove')) {
    await deleteFile(cur.photo_key);
    await sql`update members set photo_key = null, updated_at = now() where id = ${id}`;
    await audit('member.photo_remove', 'member', id);
    back2('ok=' + encodeURIComponent('Fotoğraf kaldırıldı.'));
  }
  const photo = await readUpload(fd.get('photo'));
  if (!photo) back2('err=' + encodeURIComponent('Bir fotoğraf seçin.'));
  if ('error' in photo!) back2('err=' + encodeURIComponent(photo.error));
  const p = photo as { buf: Buffer; mime: string };
  if (!p.mime.startsWith('image/')) back2('err=' + encodeURIComponent('Fotoğraf JPG, PNG, WEBP veya HEIC olmalı.'));
  let jpg: Buffer;
  try { jpg = await sharp(p.buf).rotate().resize(600, 600, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer(); }
  catch { back2('err=' + encodeURIComponent('Fotoğraf işlenemedi; farklı bir görsel deneyin.')); }
  const key = `photos/m${id}-${randomUUID().slice(0, 8)}.jpg`;
  await putFile(key, jpg!, 'image/jpeg');
  await sql`update members set photo_key = ${key}, updated_at = now() where id = ${id}`;
  await deleteFile(cur.photo_key);
  await audit('member.photo', 'member', id);
  back2('ok=' + encodeURIComponent('Fotoğraf güncellendi.'));
}

/** Diğer / önceki dernek üyelikleri: üye kendisi ya da üye düzenleme yetkilisi ekler/siler */
export async function associationAction(fd: FormData) {
  const u = await requireUser();
  const mid = Number(fd.get('member_id'));
  if (mid !== u.id && !u.perms.has('members.edit')) redirect('/?err=' + encodeURIComponent('Bu işlem için yetkiniz yok.'));
  const to = (q: Record<string, string>): never => redirect((mid === u.id ? '/profil?' : `/uyeler/${mid}?`) + new URLSearchParams(q).toString() + '#dernekler');
  if (fd.get('action') === 'delete') {
    await sql`delete from member_associations where id = ${Number(fd.get('id'))} and member_id = ${mid}`;
    await audit('member.association_remove', 'member', mid);
    to({ ok: 'Silindi.' });
  }
  const name = String(fd.get('name') ?? '').trim().slice(0, 200);
  if (!name) to({ err: 'Dernek adı zorunludur.' });
  const [{ n }] = await sql`select count(*)::int as n from member_associations where member_id = ${mid}`;
  if (n >= 30) to({ err: 'En fazla 30 kayıt eklenebilir.' });
  await sql`insert into member_associations (member_id, name, role, years, is_current) values (${mid}, ${name}, ${s(fd, 'role', 120)}, ${s(fd, 'years', 40)}, ${!!fd.get('is_current')})`;
  await audit('member.association_add', 'member', mid, name);
  to({ ok: 'Dernek üyeliği eklendi.' });
}
