import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getAppState } from '@/lib/settings';
import { vapidKeys } from '@/lib/push';
import { logoutAction } from '@/lib/actions-common';
import { Avatar, Icon } from '@/components/ui';
import { Sidebar, type NavItem } from '@/components/sidebar';
import { Flash, NavToggle, NavCloser } from '@/components/client';
import { PushSetup } from '@/components/push';
import { BackButton } from '@/components/back';
import { SiteFooter } from '@/components/footer';
import { ClosedScreen } from '@/components/closed';
import { BASE } from '@/lib/util';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  if (u.must_change_password) redirect('/sifre');
  const state = await getAppState();
  if (!state.enabled && !u.isAdmin) return <ClosedScreen message={state.message} loggedIn />;

  // Yanıt bekleyen açık acil çağrılar
  const openCallouts = u.system_account ? [] : await sql`
    select c.id, c.title, c.meet_point, c.meet_at from callouts c
    where c.status = 'acik'
      and (c.audience = 'all' or (c.audience = 'operational' and exists (select 1 from members m where m.id = ${u.id} and m.is_operational))
        or c.audience = (select 'unit:' || m.unit_id from members m where m.id = ${u.id}))
      and not exists (select 1 from callout_responses r where r.callout_id = c.id and r.member_id = ${u.id})
    order by c.id desc`;
  const [{ unread }] = await sql`
    select count(*)::int as unread from announcements a
    where (a.expires_at is null or a.expires_at >= current_date)
      and not exists (select 1 from announcement_reads r where r.announcement_id = a.id and r.member_id = ${u.id})`;
  const vapid = (await vapidKeys()).publicKey;

  const p = (x: Parameters<typeof has>[1]) => has(u, x);
  const items: NavItem[] = [
    { href: '/', label: 'Ana Sayfa', icon: <Icon name="home" /> },
    { href: '/acil', label: 'Acil Çağrı', icon: <Icon name="siren" />, badge: openCallouts.length },
    { href: '/duyurular', label: 'Duyurular', icon: <Icon name="megaphone" />, badge: unread },
    { href: '/takvim', label: 'Takvim (etkinlikler)', icon: <Icon name="calendar" /> },
    { href: '/profil', label: 'Profilim', icon: <Icon name="user" /> },
    { href: '/rehber', label: 'Üye Rehberi (telefonlar)', icon: <Icon name="users" /> },
  ];
  const ekip: NavItem[] = [
    p('members.view') && { href: '/uyeler', label: 'Üyeler (ekle / düzenle)', icon: <Icon name="users" /> },
    (p('members.view') || p('members.edit')) && { href: '/birimler', label: 'Birimler', icon: <Icon name="grid" /> },
    p('members.view') && { href: '/destek', label: 'Kim Neye Destek Olur?', icon: <Icon name="check" /> },
    (p('members.view') || p('operations.manage')) && { href: '/gorevler', label: 'Görevler (operasyonlar)', icon: <Icon name="flag" /> },
    p('trainings.manage') && { href: '/egitimler', label: 'Eğitimler ve Rozetler', icon: <Icon name="book" /> },
    (p('trainings.manage') || p('members.view')) && { href: '/egitimler/matris', label: 'Kimde Hangi Eğitim Var?', icon: <Icon name="grid" /> },
    p('attendance.manage') && { href: '/yoklama', label: 'Toplantı Yoklaması', icon: <Icon name="check" /> },
    p('dues.manage') && { href: '/aidat', label: 'Aidat Takibi', icon: <Icon name="wallet" /> },
  ].filter(Boolean) as NavItem[];
  const lojistik: NavItem[] = [
    p('inventory.manage') && { href: '/envanter', label: 'Malzemeler', icon: <Icon name="box" /> },
    p('vehicles.manage') && { href: '/araclar', label: 'Araçlar', icon: <Icon name="truck" /> },
  ].filter(Boolean) as NavItem[];
  const yonetim: NavItem[] = [
    p('documents.manage') && { href: '/sozlesmeler', label: 'İmzalanacak Belgeler', icon: <Icon name="file" /> },
    p('notify.send') && { href: '/bildirim', label: 'Telefona Bildirim Gönder', icon: <Icon name="bell" /> },
    p('roles.manage') && { href: '/roller', label: 'Kim Neyi Görebilir? (Yetkiler)', icon: <Icon name="shield" /> },
    p('audit.view') && { href: '/kayitlar', label: 'Kim Ne Yaptı? (Kayıtlar)', icon: <Icon name="list" /> },
    u.isAdmin && { href: '/sistem', label: 'Sistem Ayarları', icon: <Icon name="power" /> },
  ].filter(Boolean) as NavItem[];
  if (ekip.length) items.push({ group: 'Ekip Yönetimi' }, ...ekip);
  if (lojistik.length) items.push({ group: 'Malzeme ve Araç' }, ...lojistik);
  if (yonetim.length) items.push({ group: 'Yönetim' }, ...yonetim);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <NavToggle />
          <Link className="brand" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/icons/logo-96.png`} alt="" width={36} height={36} />
            <span><strong>GÖNDAK</strong><small>Arama Kurtarma · Üye Paneli</small></span>
          </Link>
          <div className="topbar-user">
            <Link className="topbar-me hide-mobile" href="/profil">
              <Avatar m={u} cls="avatar-sm" />
              <span>{u.first_name} {u.last_name}<small>{u.roles[0]?.name ?? 'Üye'}</small></span>
            </Link>
            <span className="hide-mobile topbar-sep" />
            <form action={logoutAction}>
              <button className="icon-btn logout-btn" title="Çıkış yap" aria-label="Çıkış yap"><Icon name="logout" /><span>Çıkış</span></button>
            </form>
          </div>
        </div>
        <div className="hazard" aria-hidden="true" />
      </header>
      <PushSetup vapid={vapid} />
      <NavCloser />
      <div className="shell">
        <Sidebar items={items} footer={u.roles.map((r) => <span key={r.id} className="chip">{r.name}</span>)} />
        <main className="content">
          <BackButton />
          {!state.enabled && <div className="alert alert-error">Uygulama şu an <b>kapalı</b>. Yalnızca Sistem Yöneticisi erişebiliyor. <Link href="/sistem">Sistem</Link></div>}
          {openCallouts.map((c) => (
            <div key={c.id} className="callout-banner">
              <span><span className="pulse" /><strong>ACİL ÇAĞRI: {c.title}</strong>{c.meet_point ? ` · Toplanma: ${c.meet_point}` : ''}</span>
              <Link className="btn btn-sm" href={`/acil/${c.id}`}>🚨 Yanıt ver</Link>
            </div>
          ))}
          <Suspense><Flash /></Suspense>
          {children}
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
