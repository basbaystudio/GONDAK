import Link from 'next/link';
import { requireUser, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { today, addDays, WARN_DAYS, fmtDate, fmtDateTime, TR_MONTHS, AVAILABILITY } from '@/lib/util';
import { Card, ExpiryBadge, PageHead, MemberLink } from '@/components/ui';
import { AvailabilityPicker } from './profil/availability';
import { InstallCard } from '@/components/install';
import { InstagramCard } from '@/components/instagram';
import { getIgPosts } from '@/lib/instagram';
import { upcomingBirthdays, birthdayMessage } from '@/lib/birthdays';
import { waLink } from '@/lib/invite';

export const metadata = { title: 'Ana Sayfa' };

export default async function Dashboard() {
  const u = await requireUser();
  const limit = addDays(today(), WARN_DAYS);
  const [s] = await sql`select
      count(*)::int as total,
      count(*) filter (where status = 'aktif')::int as active,
      count(*) filter (where status = 'pasif')::int as passive,
      count(*) filter (where status = 'aktif' and is_operational)::int as operational,
      count(*) filter (where status = 'aktif' and is_operational and availability = 'musait')::int as ready,
      count(*) filter (where afad_accredited)::int as afad,
      count(*) filter (where first_aid)::int as first_aid,
      count(*) filter (where radio)::int as radio
    from members where not system_account`;
  const [{ tcount }] = await sql`select count(*)::int as tcount from member_trainings`;
  const igPosts = await getIgPosts();
  const bdays = has(u, 'announcements.manage') ? await upcomingBirthdays(7) : [];
  const myBday = !u.system_account && (await upcomingBirthdays(0)).some((b) => b.id === u.id);
  const [{ toSign }] = u.system_account ? [{ toSign: 0 }] : await sql`select count(*)::int as "toSign" from agreements a where a.is_active and a.is_required
    and not exists (select 1 from member_agreements ma where ma.member_id = ${u.id} and ma.agreement_id = a.id)`;

  const [me] = await sql`select * from members where id = ${u.id}`;
  const [{ myAreas }] = await sql`select count(*)::int as "myAreas" from member_support_areas where member_id = ${u.id}`;
  const mine: [string, string][] = [];
  for (const [col, label] of [['afad_expiry', 'AFAD akreditasyonu'], ['first_aid_expiry', 'İlk yardım belgesi'], ['radio_expiry', 'Telsiz belgesi']] as const)
    if (me[col] && me[col] <= limit) mine.push([label, me[col]]);
  for (const t of await sql`select t.name, mt.expiry_date from member_trainings mt join trainings t on t.id = mt.training_id where mt.member_id = ${u.id} and mt.expiry_date <= ${limit}`)
    mine.push([t.name, t.expiry_date]);

  const announcements = await sql`
    select a.*, exists (select 1 from announcement_reads r where r.announcement_id = a.id and r.member_id = ${u.id}) as read
    from announcements a where (a.expires_at is null or a.expires_at >= current_date)
    order by a.pinned desc, a.id desc limit 3`;
  const events = await sql`
    select e.*, (select status from event_rsvps r where r.event_id = e.id and r.member_id = ${u.id}) as my_rsvp
    from events e where coalesce(e.end_at, e.start_at) >= now()::timestamp order by e.start_at limit 4`;

  let exp: any[] = [], missing: any[] = [];
  if (has(u, 'members.view')) {
    exp = await sql`
      select id, first_name, last_name, 'AFAD akreditasyonu' as what, afad_expiry as d from members where not system_account and status = 'aktif' and afad_expiry <= ${limit}
      union all select id, first_name, last_name, 'İlk yardım belgesi', first_aid_expiry from members where not system_account and status = 'aktif' and first_aid_expiry <= ${limit}
      union all select id, first_name, last_name, 'Telsiz belgesi', radio_expiry from members where not system_account and status = 'aktif' and radio_expiry <= ${limit}
      union all select m.id, m.first_name, m.last_name, t.name, mt.expiry_date from member_trainings mt join members m on m.id = mt.member_id join trainings t on t.id = mt.training_id
        where m.status = 'aktif' and mt.expiry_date <= ${limit}
      order by d limit 30`;
    missing = await sql`
      select m.id, m.first_name, m.last_name, a.title from members m cross join agreements a
      where not m.system_account and m.status = 'aktif' and a.is_active and a.is_required
        and not exists (select 1 from member_agreements ma where ma.member_id = m.id and ma.agreement_id = a.id)
      order by m.first_name, m.last_name limit 30`;
  }
  const isSys = me.system_account;

  return (
    <>
      <PageHead title={isSys ? 'Yönetim paneli' : `Merhaba, ${u.first_name}`} sub={`GÖNDAK üye durumu · ${fmtDate(today())}`} />
      <InstallCard />
      {myBday && <div className="alert alert-success bday-me">🎂 <b>İyi ki doğdun {u.first_name}!</b> GÖNDAK ailesi olarak doğum gününü kutlarız. 💛</div>}
      {bdays.length > 0 && (
        <Card title="🎂 Doğum günleri" id="dogum-gunleri">
          <ul className="list">{bdays.map((b) => {
            const msg = birthdayMessage(b.first_name);
            return (
              <li key={b.id + '-' + b.inDays} className="bday-row">
                <span><MemberLink m={b} /> <span className="muted small">· {b.age} yaş · {b.inDays === 0 ? <b className="badge badge-yellow">Bugün</b> : b.inDays === 1 ? 'yarın' : fmtDate(addDays(today(), b.inDays))}</span></span>
                {b.inDays === 0 && <span className="bday-actions">
                  {b.phone ? <a className="btn btn-sm btn-wa" href={waLink(b.phone, msg)} target="_blank" rel="noopener noreferrer">Kendisine kutla</a> : <span className="muted small">Telefon yok</span>}
                  <a className="btn btn-sm" href={waLink(null, msg.replace('İyi ki doğdun ' + b.first_name + '!', `Bugün ${b.first_name} ${b.last_name} arkadaşımızın doğum günü! İyi ki doğdun ${b.first_name}!`))} target="_blank" rel="noopener noreferrer">👥 Gruba gönder</a>
                </span>}
              </li>
            );
          })}</ul>
          <p className="muted small">Doğum günü gelince kutlama butonları çıkar. Butona basınca WhatsApp hazır mesajla açılır; göndermeden önce değiştirebilirsiniz. Üyenin kendisine sabah 09:00'da uygulama bildirimi de gider.</p>
        </Card>
      )}
      {toSign > 0 && (
        <div className="alert alert-info"><b>📝 İmzalamanız gereken {toSign} belge var.</b> <Link className="btn btn-sm btn-primary" href="/profil#belgeler">Oku ve imzala</Link></div>
      )}

      <section className="quick" aria-label="Hızlı işlemler">
        <h2 className="quick-title">Ne yapmak istiyorsunuz?</h2>
        <div className="quick-grid">
          {[
            has(u, 'callout.send') && { href: '/acil', ico: '🚨', t: 'Acil çağrı başlat', d: 'Herkese, bir birime ya da yönetime bildirim', cls: 'q-red' },
            has(u, 'members.edit') && { href: '/uyeler/yeni', ico: '➕', t: 'Yeni üye ekle', d: 'Ekledikten sonra WhatsApp ile giriş linki gönderilir' },
            has(u, 'members.view') && { href: '/uyeler', ico: '👥', t: 'Üyeleri gör / düzenle', d: 'Bilgiler, eğitimler, belgeler' },
            has(u, 'events.manage') && { href: '/takvim?yeni=1#event-form', ico: '🗓', t: 'Etkinlik ekle', d: 'Eğitim, tatbikat, toplantı' },
            has(u, 'announcements.manage') && { href: '/duyurular', ico: '📢', t: 'Duyuru yaz', d: 'Herkese mesaj' },
            has(u, 'trainings.manage') && { href: '/egitimler', ico: '🎖', t: 'Eğitimler ve rozetler', d: 'Eğitim ekle, üyelere işle' },
            { href: '/rehber', ico: '📞', t: 'Üye rehberi', d: 'Telefon numaraları' },
            { href: '/takvim', ico: '📅', t: 'Takvim', d: 'Yaklaşan etkinlikler' },
            !isSys && { href: '/profil', ico: '🙋', t: 'Benim bilgilerim', d: 'Müsaitlik, destek alanları, şifre' },
          ].filter(Boolean).map((q: any) => (
            <Link key={q.href} href={q.href} className={`quick-tile ${q.cls ?? ''}`}>
              <span className="q-ico" aria-hidden="true">{q.ico}</span>
              <span><strong>{q.t}</strong><small>{q.d}</small></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="stats">
        <div className="stat"><span className="stat-num">{s.total}</span><span className="stat-label">Toplam üye</span></div>
        <div className="stat stat-green"><span className="stat-num">{s.active}</span><span className="stat-label">Aktif</span></div>
        <div className="stat stat-gray"><span className="stat-num">{s.passive}</span><span className="stat-label">Pasif</span></div>
        <div className="stat stat-yellow"><span className="stat-num">{s.operational}</span><span className="stat-label">Operasyonel</span></div>
        <div className="stat stat-green"><span className="stat-num">{s.ready}</span><span className="stat-label">Şu an müsait (operasyonel)</span></div>
        <div className="stat"><span className="stat-num">{s.afad}</span><span className="stat-label">AFAD akrediteli</span></div>
      </section>

      {!isSys && (
        <Card title="Durumum">
          <p className="muted small">Acil çağrılarda müsait üyeler öne çıkar. Şu anki durumunuz: <b>{AVAILABILITY[me.availability] ?? me.availability}</b>{me.availability_until ? ` (${fmtDate(me.availability_until)} tarihine kadar)` : ''}</p>
          <AvailabilityPicker current={me.availability} />
          {(!Object.keys(me.weekly_availability ?? {}).length || !myAreas) && (
            <p className="nudge">
              {!Object.keys(me.weekly_availability ?? {}).length && <Link href="/profil#musaitlik">🗓 Müsait olduğunuz gün ve saatleri seçin</Link>}
              {!myAreas && <Link href="/profil#destek">🤝 Derneğe hangi konularda destek olabileceğinizi işaretleyin</Link>}
            </p>
          )}
        </Card>
      )}

      <div className="grid-2">
        <Card title="Duyurular" actions={<Link className="btn btn-sm btn-ghost" href="/duyurular">Tümü</Link>}>
          {!announcements.length && <p className="muted">Güncel duyuru yok.</p>}
          <ul className="list">
            {announcements.map((a) => (
              <li key={a.id}><span>{a.pinned && '📌 '}<Link href="/duyurular">{a.title}</Link><br /><span className="muted small">{fmtDateTime(a.created_at)}</span></span>
                {!a.read && <span className="badge badge-yellow">Yeni</span>}</li>
            ))}
          </ul>
        </Card>
        <Card title="Yaklaşan etkinlikler" actions={<Link className="btn btn-sm btn-ghost" href="/takvim">Takvim</Link>}>
          {!events.length && <p className="muted">Planlanmış etkinlik yok.</p>}
          <ul className="ev-list">
            {events.map((e) => {
              const d = e.start_at as string;
              return (
                <li key={e.id}><Link href={`/takvim/${e.id}`} className={`cat-${e.category}`}>
                  <span className="ev-date"><b>{Number(d.slice(8, 10))}</b>{TR_MONTHS[Number(d.slice(5, 7))].slice(0, 3)}</span>
                  <span><strong>{e.title}</strong><br /><span className="muted small">{e.all_day ? 'Tüm gün' : d.slice(11, 16)}{e.location ? ' · ' + e.location : ''}</span></span>
                  {e.my_rsvp === 'katilacak' && <span className="badge badge-green">Katılıyorum</span>}
                </Link></li>
              );
            })}
          </ul>
        </Card>
      </div>

      {mine.length > 0 && (
        <Card title="Sizin için hatırlatmalar">
          <ul className="list">{mine.map(([l, d], i) => <li key={i}><span>{l} · {fmtDate(d)}</span><ExpiryBadge d={d} /></li>)}</ul>
        </Card>
      )}

      <InstagramCard posts={igPosts} canEdit={has(u, 'announcements.manage')} />
      {has(u, 'members.view') && (
        <div className="grid-2">
          <Card title="Süresi dolan / yaklaşan belgeler">
            {!exp.length ? <p className="muted">Önümüzdeki {WARN_DAYS} gün içinde süresi dolan belge yok.</p> : (
              <ul className="list">{exp.map((x, i) => (
                <li key={i}><MemberLink m={x} /><span className="muted small">{x.what} · {fmtDate(x.d)}</span><ExpiryBadge d={x.d} /></li>
              ))}</ul>
            )}
          </Card>
          <Card title="İmzalanmamış zorunlu sözleşmeler">
            {!missing.length ? <p className="muted">Tüm aktif üyelerin zorunlu belgeleri tamam.</p> : (
              <ul className="list">{missing.map((x, i) => <li key={i}><MemberLink m={x} /><span className="badge badge-red">{x.title}</span></li>)}</ul>
            )}
          </Card>
        </div>
      )}
      <p className="muted small" style={{ marginTop: '1rem' }}>Toplam {tcount} eğitim kaydı.</p>
    </>
  );
}
