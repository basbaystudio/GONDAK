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
      // Son alan: public/rozetler altındaki hazır rozet görseli
      const list: [string, string, number | null, boolean, string | null][] = [
        ['Temel Arama Kurtarma', 'Arama Kurtarma', null, true, null],
        ['Kentsel Arama Kurtarma', 'Arama Kurtarma', null, true, 'kentsel-arama-kurtarma'],
        ['Doğada Arama Kurtarma', 'Arama Kurtarma', null, false, 'dogada-arama-kurtarma'],
        ['Su Altı ve Üstü Arama Kurtarma', 'Teknik Kurtarma', null, false, 'su-arama-kurtarma'],
        ['İple Erişim', 'Teknik Kurtarma', null, false, 'iple-erisim'],
        ['Pusula ve Navigasyon (Doğada Yön Bulma)', 'Arama Kurtarma', null, false, 'pusula-navigasyon'],
        ['Telsiz ve İletişim', 'Haberleşme', null, false, 'telsiz-iletisim'],
        ['Lojistik ve Envanter', 'Lojistik', null, false, 'lojistik-envanter'],
        ['Temel İlk Yardım', 'Sağlık', 36, true, null], ['Afet Bilinci', 'Genel', null, true, null],
        ['Yangın Eğitimi', 'Genel', null, false, null], ['KBRN Farkındalık', 'Genel', null, false, null],
      ];
      for (const [n, cat, v, core, badge] of list)
        await tx`insert into trainings (name, category, validity_months, is_core, badge_key) values (${n}, ${cat}, ${v}, ${core}, ${badge ? `rozetler/${badge}.png` : null})`;
    }
    const [{ un }] = await tx`select count(*)::int as un from units`;
    if (!un) for (const [i, n] of ['Arama Kurtarma', 'Sağlık / İlk Yardım', 'Lojistik', 'Haberleşme', 'Eğitim', 'Sosyal Medya ve Tanıtım'].entries())
      await tx`insert into units (name, sort) values (${n}, ${i})`;
    const [{ sa }] = await tx`select count(*)::int as sa from support_areas`;
    if (!sa) {
      const areas: [string, string][] = [
        ['Deprem / enkaz arama kurtarma', 'Saha'], ['Doğada arama kurtarma', 'Saha'], ['Su / sel kurtarma', 'Saha'], ['İlk yardım ve sağlık', 'Saha'],
        ['Haberleşme / telsiz', 'Saha'], ['Sahada yemek dağıtımı', 'Saha'], ['Lojistik ve taşıma', 'Saha'], ['Araç kullanımı', 'Saha'],
        ['Çadır / kamp kurulumu', 'Saha'], ['Psikososyal destek', 'Saha'],
        ['Sosyal medya', 'Destek'], ['Fotoğraf / video çekimi', 'Destek'], ['Grafik tasarım', 'Destek'], ['Yazılım / bilişim', 'Destek'],
        ['Eğitim verme', 'Destek'], ['Halkla ilişkiler / basın', 'Destek'], ['Muhasebe / evrak işleri', 'Destek'], ['Bağış ve sponsorluk', 'Destek'],
        ['Tercümanlık / yabancı dil', 'Destek'],
      ];
      for (const [i, [n, c]] of areas.entries()) await tx`insert into support_areas (name, category, sort) values (${n}, ${c}, ${i})`;
    }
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
