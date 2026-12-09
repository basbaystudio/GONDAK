'use server';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { SCHEMA_SQL } from '@/lib/schema';
import { DEFAULT_ROLES } from '@/lib/perms';
import { hashPassword, createSession } from '@/lib/auth';
import { passwordProblem } from '@/lib/util';
import { ensureBucket } from '@/lib/storage';
import { setAppState } from '@/lib/settings';
import { vapidKeys } from '@/lib/push';

export async function installAction(fd: FormData) {
  const username = String(fd.get('username') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const fail = (m: string) => redirect('/kurulum?err=' + encodeURIComponent(m));
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) fail('Kullanıcı adı geçersiz.');
  if (passwordProblem(password)) fail(passwordProblem(password)!);

  try {
    await sql.unsafe(SCHEMA_SQL);
  } catch (e: any) {
    fail('Veritabanı hatası: ' + e.message);
  }
  const [exists] = await sql`select 1 from members where system_account limit 1`;
  if (exists) redirect('/login');

  let adminId = 0;
  await sql.begin(async (tx) => {
    const [{ c }] = await tx`select count(*)::int as c from roles`;
    if (!c) for (const r of DEFAULT_ROLES) await tx`insert into roles (name, description, permissions, is_system) values (${r.name}, ${r.description}, ${tx.json(r.perms)}, ${!!r.system})`;
    const [{ t }] = await tx`select count(*)::int as t from trainings`;
    if (!t) {
      const list: [string, string, number | null, boolean][] = [
        ['Temel Arama Kurtarma', 'Arama Kurtarma', null, true], ['Enkaz Arama Kurtarma', 'Arama Kurtarma', null, true],
        ['Halat Teknikleri', 'Teknik Kurtarma', null, false], ['Su Üstü Kurtarma', 'Teknik Kurtarma', null, false],
        ['Temel İlk Yardım', 'Sağlık', 36, true], ['Afet Bilinci', 'Genel', null, true], ['Telsiz Haberleşme', 'Haberleşme', null, false],
        ['Yangın Eğitimi', 'Genel', null, false], ['KBRN Farkındalık', 'Genel', null, false], ['Doğa Arama Kurtarma', 'Arama Kurtarma', null, false],
      ];
      for (const [n, cat, v, core] of list) await tx`insert into trainings (name, category, validity_months, is_core) values (${n}, ${cat}, ${v}, ${core})`;
    }
    const [{ un }] = await tx`select count(*)::int as un from units`;
    if (!un) for (const [i, n] of ['Arama Kurtarma', 'Sağlık / İlk Yardım', 'Lojistik', 'Haberleşme', 'Eğitim', 'Sosyal Medya ve Tanıtım'].entries())
      await tx`insert into units (name, sort) values (${n}, ${i})`;
    const [{ a }] = await tx`select count(*)::int as a from agreements`;
    if (!a) for (const [title, kind] of [['Gönüllü Üyelik Sözleşmesi', 'sozlesme'], ['Sorumluluk Feragatnamesi', 'feragatname'], ['KVKK Aydınlatma ve Açık Rıza Metni', 'sozlesme']])
      await tx`insert into agreements (title, kind, version) values (${title}, ${kind}, '1')`;
    const [m] = await tx`insert into members (first_name, last_name, status, system_account, username, password_hash, login_enabled, must_change_password)
      values ('Sistem', 'Yöneticisi', 'aktif', true, ${username}, ${await hashPassword(password)}, true, false) returning id`;
    adminId = m.id;
    await tx`insert into member_roles (member_id, role_id) select ${m.id}, id from roles where is_system limit 1`;
    await tx`insert into audit_log (actor_id, action, entity) values (${m.id}, 'system.install', 'system')`;
  });
  await ensureBucket();
  await vapidKeys();
  await setAppState(true, 'kurulum');
  await createSession(adminId);
  redirect('/?ok=' + encodeURIComponent('Kurulum tamamlandı. Hoş geldiniz!'));
}
