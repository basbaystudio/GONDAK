import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, canViewMember, canViewSensitive, canViewDocs, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { dec } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { vapidKeys } from '@/lib/push';
import { BASE, DOC_CATEGORIES, fmtDate, fmtDateTime, humanSize, today, OP_KINDS, ITEM_STATUS, AVAILABILITY } from '@/lib/util';
import { Avatar, Card, ExpiryBadge, Kv, Avail, Hidden, Badge, OfficialCerts, BadgeTile } from '@/components/ui';
import { Submit, CopyButton } from '@/components/client';
import { siteOrigin, inviteMessage, waLink, waNumber, INVITE_DAYS } from '@/lib/invite';
import { PushToggle } from '@/components/push';
import { AvailabilityPicker } from '../../profil/availability';
import { WeeklyAvailabilityForm } from '../../profil/weekly';
import { PhotoEditor } from './photo';
import { saveSupportAreasAction } from '../../profil/actions';
import { cleanSchedule, scheduleSummary } from '@/lib/schedule';
import { trainingAction, documentAction, agreementAction, deleteMemberAction, inviteAction, associationAction } from '../actions';

function Lic({ has: h, no, expiry, extra }: { has: boolean; no?: string; expiry?: string; extra?: string }) {
  return (
    <>
      {h ? <span className="badge badge-green">Var</span> : <span className="badge badge-gray">Yok</span>}
      {extra && <span className="small"> {extra}</span>}
      {no && <span className="muted small"> No: {no}</span>}
      {expiry && <><span className="small"> Bitiş {fmtDate(expiry)} </span><ExpiryBadge d={expiry} /></>}
    </>
  );
}

export async function MemberView({ id, self = false, davet }: { id: number; self?: boolean; davet?: string }) {
  const u = await requireUser();
  const [m] = await sql`select m.*, un.name as unit_name from members m left join units un on un.id = m.unit_id where m.id = ${id}`;
  if (!m) notFound();
  if (!canViewMember(u, id)) notFound();
  const isSelf = u.id === id;
  const sens = canViewSensitive(u, id);
  const docsOk = canViewDocs(u, id);
  if (sens && !isSelf) await audit('member.view_sensitive', 'member', id);

  const areas = await sql`select a.id, a.name, a.category, (ma.member_id is not null) as mine from support_areas a
    left join member_support_areas ma on ma.area_id = a.id and ma.member_id = ${id}
    where ${isSelf ? sql`a.is_active or ma.member_id is not null` : sql`ma.member_id is not null`} order by a.sort, a.name`;
  const [trainings, docs, agreements, roles, ops, items, dues, assocs] = await Promise.all([
    sql`select mt.*, t.name, t.category, t.badge_key from member_trainings mt join trainings t on t.id = mt.training_id where mt.member_id = ${id} order by mt.completed_date desc nulls last`,
    docsOk ? sql`select * from documents where member_id = ${id} order by created_at desc` : Promise.resolve([] as any[]),
    sql`select a.*, ma.id as ma_id, ma.signed_date, ma.document_id, ma.method from agreements a
        left join member_agreements ma on ma.agreement_id = a.id and ma.member_id = ${id}
        where a.is_active or ma.id is not null order by a.kind, a.title`,
    sql`select r.name from roles r join member_roles mr on mr.role_id = r.id where mr.member_id = ${id}`,
    sql`select o.id, o.title, o.kind, o.start_at, om.hours, om.task from operation_members om join operations o on o.id = om.operation_id where om.member_id = ${id} order by o.start_at desc`,
    sql`select * from inventory_items where assigned_to = ${id} order by name`,
    sql`select y.year, y.amount, coalesce(sum(p.amount), 0)::numeric as paid from dues_years y
        left join dues_payments p on p.year = y.year and p.member_id = ${id} group by y.year, y.amount order by y.year desc limit 3`,
    sql`select * from member_associations where member_id = ${id} order by is_current desc, id desc`,
  ]);
  const opHours = ops.reduce((a, o) => a + Number(o.hours || 0), 0);
  const catalog = has(u, 'trainings.manage') ? await sql`select id, name, validity_months, badge_key from trainings where is_active order by name` : [];
  const unsigned = agreements.filter((a) => !a.ma_id && a.is_active);
  let att: any = null;
  if (has(u, 'attendance.manage')) {
    [att] = await sql`select count(*) filter (where present)::int as p, count(*)::int as t, count(*) filter (where not present and excused)::int as ex from attendance where member_id = ${id}`;
  }
  const vapid = isSelf ? (await vapidKeys()).publicKey : '';
  const canTr = has(u, 'trainings.manage'), canDoc = has(u, 'documents.manage');

  const canInvite = has(u, 'accounts.manage') && !m.system_account && !isSelf;
  const token = canInvite && davet ? dec(davet) : null;
  let invite: { link: string; text: string; wa: string; phoneOk: boolean } | null = null;
  if (token && m.username) {
    const link = `${await siteOrigin()}/davet/${token}`;
    const text = inviteMessage(m.first_name, m.username, link);
    invite = { link, text, wa: waLink(m.phone, text), phoneOk: !!waNumber(m.phone) };
  }

  return (
    <>
      {invite && (
        <section className="card invite-card" id="davet">
          <h2>📲 Son adım: Giriş linkini gönder</h2>
          <p>Aşağıdaki yeşil butona basın. WhatsApp açılacak, mesaj hazır olacak. Sadece <b>📤 Gönder</b>'e basın.</p>
          <div className="invite-who">
            <span>Kime: <b>{m.first_name} {m.last_name}</b> {invite.phoneOk ? <span className="muted">({m.phone})</span> : <span className="badge badge-yellow">telefon kayıtlı değil, WhatsApp'ta kişiyi siz seçeceksiniz</span>}</span>
            <span>Kullanıcı adı: <code>{m.username}</code></span>
          </div>
          <div className="invite-actions">
            <a className="btn btn-wa btn-lg" href={invite.wa} target="_blank" rel="noopener">WhatsApp ile gönder</a>
            <CopyButton text={invite.text} label="📋 Mesajı kopyala" />
          </div>
          <details className="invite-preview"><summary>Gidecek mesajı göster</summary><pre>{invite.text}</pre></details>
          <p className="muted small">Link {INVITE_DAYS} gün geçerlidir ve tek kullanımlıktır. Üye linke dokunup şifresini oluşturunca panele girer. Kaybolursa bu sayfadan yeni link gönderebilirsiniz.</p>
        </section>
      )}
      {canInvite && !invite && !m.password_hash && m.status === 'aktif' && (
        <section className="card invite-card invite-pending">
          <h2>🔑 Bu üye henüz panele giremiyor</h2>
          <p>Üyeye bir giriş linki gönderin. Linke dokunup kendi şifresini oluşturacak.</p>
          <form action={inviteAction}><Hidden id={id} /><Submit className="btn btn-wa btn-lg">Giriş linki hazırla (WhatsApp)</Submit></form>
        </section>
      )}
      <div className="profile-head card">
        {has(u, 'members.edit') && !m.system_account
          ? <PhotoEditor id={id} hasPhoto={!!m.photo_key}><Avatar m={m as any} cls="avatar-xl" /></PhotoEditor>
          : <Avatar m={m as any} cls="avatar-xl" />}
        <div className="ph-body">
          <h1>{m.first_name} {m.last_name}</h1>
          <p className="muted">{m.member_no ? `Üye No: ${m.member_no} · ` : ''}{m.unit_name ? <Link href={`/birimler/${m.unit_id}`}>{m.unit_name}</Link> : ''}</p>
          <div className="tags">
            <span className={`badge ${m.status === 'aktif' ? 'badge-green' : 'badge-gray'}`}>{m.status === 'aktif' ? 'Aktif' : 'Pasif'}</span>
            <span className={`badge ${m.is_operational ? 'badge-yellow' : 'badge-gray'}`}>{m.is_operational ? 'Operasyonel' : 'Operasyonel değil'}</span>
            {sens && m.blood_type && <span className="badge badge-red">Kan: {m.blood_type}</span>}
            <Avail v={m.availability} />
            {roles.map((r) => <span key={r.name} className="chip">{r.name}</span>)}
          </div>
        </div>
        <div className="ph-actions">
          {has(u, 'members.edit') && <Link className="btn btn-primary" href={`/uyeler/${id}/duzenle`}>✏️ Bilgileri düzenle</Link>}
          {canInvite && m.password_hash && m.status === 'aktif' && <form action={inviteAction}><Hidden id={id} /><Submit className="btn" confirm="Üyeye yeni bir giriş linki hazırlansın mı? (Şifresini unuttuysa bununla yenisini oluşturur.)">📲 Yeni giriş linki gönder</Submit></form>}
          {(has(u, 'accounts.manage') || has(u, 'roles.manage')) && <Link className="btn" href={`/uyeler/${id}/hesap`}>🔑 Giriş ve yetkiler</Link>}
          {isSelf && <Link className="btn btn-primary" href="/profil/duzenle">✏️ Bilgilerimi güncelle</Link>}
          {isSelf && <Link className="btn" href="/sifre">🔒 Şifremi değiştir</Link>}
        </div>
        <OfficialCerts m={m} />
        {(() => {
          const bs = [...new Map(trainings.filter((t) => t.badge_key && (!t.expiry_date || t.expiry_date >= today())).map((t) => [t.training_id, t])).values()];
          return bs.length ? (
            <div className="ph-badges">
              <span className="ph-badges-title">Eğitim rozetleri</span>
              <div className="badge-row badge-tiles" aria-label="Eğitim rozetleri">{bs.map((t) => <BadgeTile key={t.training_id} t={t} size={64} />)}</div>
            </div>
          ) : null;
        })()}
      </div>

      {isSelf && unsigned.length > 0 && (
        <Card title={`📝 İmzalamanız gereken belgeler (${unsigned.length})`} className="card-alert" id="belgeler">
          <p className="small">Aşağıdaki belgeleri henüz imzalamadınız. Belgeye dokunun, okuyun ve parmağınızla imzalayın.</p>
          <ul className="list">{unsigned.map((a) => (
            <li key={a.id}>
              <span><Link href={`/belge/${a.id}`}><strong>{a.title}</strong></Link> <span className="muted small">{a.kind === 'feragatname' ? 'Feragatname' : a.kind === 'kvkk' ? 'Aydınlatma metni' : 'Sözleşme'}{a.version ? ` · v${a.version}` : ''}{a.is_required ? ' · zorunlu' : ''}</span>
                {a.description && <span className="muted small" style={{ display: 'block' }}>{a.description}</span>}</span>
              <Link className="btn btn-sm btn-primary" href={`/belge/${a.id}`}>✍️ Oku ve imzala</Link>
            </li>
          ))}</ul>
        </Card>
      )}
      {isSelf && (
        <Card title="Durumum ve bildirimler">
          <p className="muted small">Durumunuz acil çağrılarda ekibe gösterilir.{m.availability_at ? ` Son güncelleme: ${fmtDateTime(m.availability_at)}` : ''}</p>
          <AvailabilityPicker current={m.availability} />
          <hr />
          <PushToggle vapid={vapid} />
        </Card>
      )}
      {isSelf ? (
        <Card title="Müsait olduğum günler ve saatler" id="musaitlik">
          <p className="muted small">Haftalık planınız acil çağrı ve görev planlamasında ekibe gösterilir. Anlık durumunuz (yukarıda) her zaman önceliklidir.</p>
          <WeeklyAvailabilityForm initial={cleanSchedule(m.weekly_availability)} />
        </Card>
      ) : null}
      {isSelf ? (
        <Card title="Derneğe hangi konularda destek olabilirim?" id="destek">
          <p className="muted small">Bildiğiniz, yapabildiğiniz ya da yapmak istediğiniz her şeyi işaretleyin. Yönetim, ihtiyaç olduğunda kime ulaşacağını buradan görür.</p>
          <form action={saveSupportAreasAction} className="form">
            {[...new Set(areas.map((a) => a.category ?? 'Diğer'))].map((cat) => (
              <fieldset key={cat} className="area-group"><legend>{cat === 'Saha' ? 'Sahada' : cat === 'Destek' ? 'Masa başı / destek' : cat}</legend>
                <div className="area-chips">{areas.filter((a) => (a.category ?? 'Diğer') === cat).map((a) => (
                  <label key={a.id} className="area-chip"><input type="checkbox" name="area" value={a.id} defaultChecked={a.mine} /><span>{a.name}</span></label>
                ))}</div>
              </fieldset>
            ))}
            <label>Listede olmayan başka bir konu / not<input name="support_note" maxLength={300} defaultValue={m.support_note ?? ''} placeholder="Örn. dron kullanabilirim, aşçıyım, İngilizce biliyorum" /></label>
            <Submit>💾 Kaydet</Submit>
          </form>
        </Card>
      ) : (areas.length > 0 || m.support_note) ? (
        <Card title="Destek olabileceği alanlar">
          <div className="area-chips">{areas.map((a) => <Link key={a.id} className="area-chip on" href={`/destek?alan=${a.id}`}><span>{a.name}</span></Link>)}</div>
          {m.support_note && <p className="small">Not: {m.support_note}</p>}
        </Card>
      ) : null}

      <div className="grid-2">
        <Card title="Kişisel bilgiler">
          <dl className="kvs">
            {sens && <Kv label="T.C. Kimlik No">{dec(m.tc_enc)}</Kv>}
            {sens && <Kv label="Doğum tarihi">{m.birth_date && fmtDate(m.birth_date)}</Kv>}
            <Kv label="Cinsiyet">{m.gender}</Kv>
            <Kv label="Telefon">{m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}>{m.phone}</a>}</Kv>
            <Kv label="E-posta">{m.email}</Kv>
            {sens && <Kv label="Adres">{m.address}</Kv>}
            <Kv label="Meslek">{m.profession}</Kv>
            <Kv label="Ehliyet">{m.driving_license}</Kv>
          </dl>
        </Card>
        <Card title="Üyelik">
          <dl className="kvs">
            <Kv label="Derneğe katılım">{m.join_date && fmtDate(m.join_date)}</Kv>
            {m.join_date && <Kv label="Üyelik süresi">{Math.floor((Date.parse(today()) - Date.parse(m.join_date)) / (365.25 * 864e5))} yıl</Kv>}
            <Kv label="Durum">{m.status === 'aktif' ? 'Aktif' : 'Pasif'}</Kv>
            <Kv label="Operasyonel">{m.is_operational ? 'Evet' : 'Hayır'}</Kv>
            <Kv label="Birim">{m.unit_name}</Kv>
            <Kv label="Müsait gün/saatler">{scheduleSummary(cleanSchedule(m.weekly_availability))}</Kv>
            <Kv label="Müsaitlik">{AVAILABILITY[m.availability]}</Kv>
            <Kv label="Görev sayısı / saati">{ops.length ? `${ops.length} görev · ${opHours} saat` : null}</Kv>
            {has(u, 'members.edit') && m.notes && <Kv label="Notlar">{m.notes}</Kv>}
          </dl>
        </Card>
        {sens && (
          <Card title="Sağlık & acil durum" className="card-alert">
            <dl className="kvs">
              <Kv label="Kan grubu">{m.blood_type}</Kv>
              <Kv label="Kullandığı ilaçlar">{dec(m.medications_enc)}</Kv>
              <Kv label="Alerjiler">{dec(m.allergies_enc)}</Kv>
              <Kv label="Sağlık notu / kronik">{dec(m.health_notes_enc)}</Kv>
              <Kv label="Acil durumda aranacak">{[m.emergency_name, m.emergency_relation && `(${m.emergency_relation})`].filter(Boolean).join(' ')}</Kv>
              <Kv label="Acil durum telefonu">{m.emergency_phone}</Kv>
            </dl>
          </Card>
        )}
        <Card title="Lisans & akreditasyon">
          <dl className="kvs">
            <Kv label="AFAD akreditasyonu"><Lic has={m.afad_accredited} no={m.afad_no} expiry={m.afad_expiry} /></Kv>
            <Kv label="İlk yardım lisansı"><Lic has={m.first_aid} no={m.first_aid_no} expiry={m.first_aid_expiry} /></Kv>
            <Kv label="Telsiz lisansı"><Lic has={m.radio} no={m.radio_no} expiry={m.radio_expiry} extra={[m.radio_class, m.radio_callsign && `Çağrı: ${m.radio_callsign}`].filter(Boolean).join(' · ')} /></Kv>
          </dl>
        </Card>
      </div>

      {(() => {
        const canAssoc = isSelf || has(u, 'members.edit');
        if (!assocs.length && !canAssoc) return null;
        return (
          <Card title="🤝 Diğer / önceki dernek üyelikleri" count={assocs.length} id="dernekler">
            {assocs.length ? (
              <ul className="list">{assocs.map((x) => (
                <li key={x.id}>
                  <span><strong>{x.name}</strong>{x.is_current && <span className="badge badge-green">Hâlâ üye</span>}
                    {(x.role || x.years) && <span className="muted small" style={{ display: 'block' }}>{[x.role, x.years].filter(Boolean).join(' · ')}</span>}</span>
                  {canAssoc && <form action={associationAction}><Hidden action="delete" id={x.id} member_id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Bu kayıt silinsin mi?">🗑</Submit></form>}
                </li>
              ))}</ul>
            ) : <p className="muted small">Başka bir derneğe üye olduysanız ya da şu an üyeyseniz buraya ekleyebilirsiniz.</p>}
            {canAssoc && (
              <details className="add-box">
                <summary className="btn btn-sm">➕ Dernek ekle</summary>
                <form action={associationAction} className="form form-grid">
                  <Hidden action="add" member_id={id} />
                  <label className="span-2">Dernek / kurum adı *<input name="name" required maxLength={200} placeholder="Örn. AKUT, Kızılay, başka bir arama kurtarma derneği" /></label>
                  <label>Görevi<input name="role" maxLength={120} placeholder="Örn. Gönüllü, ekip lideri" /></label>
                  <label>Yıllar<input name="years" maxLength={40} placeholder="Örn. 2018–2022" /></label>
                  <label className="check span-2"><input type="checkbox" name="is_current" value="1" /> Hâlâ üyesi</label>
                  <Submit>💾 Ekle</Submit>
                </form>
              </details>
            )}
          </Card>
        );
      })()}
      <Card title="Aldığı eğitimler" count={trainings.length}>
        {trainings.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Eğitim</th><th>Tarih</th><th>Geçerlilik</th><th>Veren kurum</th><th>Saat</th><th>Sertifika</th>{canTr && <th />}</tr></thead>
            <tbody>{trainings.map((t) => (
              <tr key={t.id}>
                <td><Badge t={t} /> <strong>{t.name}</strong>{t.category && <><br /><span className="muted small">{t.category}</span></>}</td>
                <td>{fmtDate(t.completed_date)}</td>
                <td>{t.expiry_date ? <>{fmtDate(t.expiry_date)} <ExpiryBadge d={t.expiry_date} /></> : <span className="muted">Süresiz</span>}</td>
                <td>{t.provider ?? '—'}</td><td>{t.hours ?? '—'}</td>
                <td>{t.certificate_no} {t.document_id && docsOk && <a className="small" href={`${BASE}/api/dosya/${t.document_id}`} target="_blank">Belge</a>}</td>
                {canTr && <td><form action={trainingAction}><Hidden action="delete" id={t.id} member_id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Bu eğitim kaydı silinsin mi?">🗑 Sil</Submit></form></td>}
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted">Henüz eğitim kaydı yok.</p>}
        {canTr && (() => {
          const have = new Set(trainings.map((t) => t.training_id));
          const left = catalog.filter((c) => !have.has(c.id));
          return left.length ? (
            <details className="add-box" open={!trainings.length}>
              <summary className="btn btn-sm btn-primary">✅ Aldığı eğitimleri işaretle (hızlı)</summary>
              <form action={trainingAction} className="form">
                <Hidden action="bulk" member_id={id} />
                <p className="muted small">Bu üyenin aldığı eğitimlere dokunup işaretleyin, sonra kaydedin. Tarih bilmiyorsanız boş bırakabilirsiniz.</p>
                <div className="tr-pick">{left.map((c) => (
                  <label key={c.id} className="tr-pick-item">
                    <input type="checkbox" name="training_ids" value={c.id} />
                    <span className="tr-pick-box">{c.badge_key ? <Badge t={c} size={44} /> : <span className="tr-pick-ico">🎓</span>}<span>{c.name}</span></span>
                  </label>
                ))}</div>
                <div className="form-grid">
                  <label>Tamamlanma tarihi (isteğe bağlı)<input type="date" name="completed_date" max={today()} /></label>
                  <label>Veren kurum (isteğe bağlı)<input name="provider" maxLength={150} placeholder="GÖNDAK, AFAD…" /></label>
                </div>
                <Submit>💾 Seçilenleri kaydet</Submit>
              </form>
            </details>
          ) : null;
        })()}
        {canTr && (
          <details className="add-box">
            <summary className="btn btn-sm">➕ Ayrıntılı eğitim ekle (sertifika, saat…)</summary>
            {!catalog.length ? <p className="muted">Önce <Link href="/egitimler">eğitim kataloğuna</Link> eğitim ekleyin.</p> : (
              <form action={trainingAction} className="form form-grid">
                <Hidden action="add" member_id={id} />
                <label>Eğitim<select name="training_id" required>{catalog.map((c) => <option key={c.id} value={c.id}>{c.name}{c.validity_months ? ` (${c.validity_months} ay geçerli)` : ''}</option>)}</select></label>
                <label>Tamamlanma tarihi<input type="date" name="completed_date" required max={today()} /></label>
                <label>Geçerlilik bitişi<input type="date" name="expiry_date" /><small className="muted">Boşsa katalogdaki süre uygulanır.</small></label>
                <label>Veren kurum<input name="provider" maxLength={150} placeholder="AFAD, Kızılay, GÖNDAK…" /></label>
                <label>Süre (saat)<input type="number" name="hours" min={0} max={2000} /></label>
                <label>Sertifika no<input name="certificate_no" maxLength={80} /></label>
                <label className="span-2">Sertifika dosyası (isteğe bağlı)<input type="file" name="file" accept=".pdf,image/*,.doc,.docx" /></label>
                <label className="span-2">Not<input name="notes" maxLength={500} /></label>
                <Submit>💾 Kaydet</Submit>
              </form>
            )}
          </details>
        )}
      </Card>

      <Card title="Sözleşmeler & feragatnameler">
        {!agreements.length && <p className="muted">Tanımlı sözleşme yok.</p>}
        <ul className="list">{agreements.map((a) => (
          <li key={a.id}>
            <span><strong>{a.title}</strong> <span className="muted small">{a.kind === 'feragatname' ? 'Feragatname' : a.kind === 'kvkk' ? 'Aydınlatma metni' : 'Sözleşme'}{a.version ? ` · v${a.version}` : ''}</span></span>
            {a.ma_id ? (
              <span className="actions">
                <Link className="badge badge-green" href={`/belge/${a.id}${isSelf ? '' : `?uye=${id}`}`}>{a.method === 'online' ? '✍️ Online imzalandı' : 'İmzalandı'} · {fmtDate(a.signed_date)}</Link>
                {a.document_id && docsOk && <a className="small" href={`${BASE}/api/dosya/${a.document_id}`} target="_blank">İmzalı kopya</a>}
                {canDoc && <form action={agreementAction} className="inline-form"><Hidden action="delete" id={a.ma_id} member_id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="İmza kaydı kaldırılsın mı?">Kaldır</Submit></form>}
              </span>
            ) : isSelf && a.is_active ? <Link className="btn btn-sm btn-primary" href={`/belge/${a.id}`}>✍️ Oku ve imzala</Link>
              : <span className={`badge ${a.is_required ? 'badge-red' : 'badge-gray'}`}>{a.is_required ? 'İmzalanmadı (zorunlu)' : 'İmzalanmadı'}</span>}
          </li>
        ))}</ul>
        {canDoc && unsigned.length > 0 && (
          <details className="add-box">
            <summary className="btn btn-sm">➕ İmza kaydı ekle</summary>
            <form action={agreementAction} className="form form-grid">
              <Hidden action="add" member_id={id} />
              <label>Sözleşme / feragatname<select name="agreement_id" required>{unsigned.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
              <label>İmza tarihi<input type="date" name="signed_date" required defaultValue={today()} max={today()} /></label>
              <label className="span-2">İmzalı kopya (PDF / fotoğraf)<input type="file" name="file" accept=".pdf,image/*" /></label>
              <label className="span-2">Not<input name="notes" maxLength={250} /></label>
              <Submit>💾 Kaydet</Submit>
            </form>
          </details>
        )}
      </Card>

      {docsOk && (
        <Card title="Belgeler" count={docs.length}>
          {docs.length ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Belge</th><th>Tür</th><th>Geçerlilik</th><th>Yüklenme</th><th /></tr></thead>
              <tbody>{docs.map((d: any) => (
                <tr key={d.id}>
                  <td><a href={`${BASE}/api/dosya/${d.id}`} target="_blank">{d.title}</a><br /><span className="muted small">{d.original_name} · {humanSize(d.size)}</span></td>
                  <td>{DOC_CATEGORIES[d.category] ?? d.category}</td>
                  <td>{d.expiry_date ? <>{fmtDate(d.expiry_date)} <ExpiryBadge d={d.expiry_date} /></> : '—'}</td>
                  <td>{fmtDateTime(d.created_at)}</td>
                  <td className="nowrap">
                    <a className="btn btn-sm" href={`${BASE}/api/dosya/${d.id}?dl=1`}>⬇️ İndir</a>{' '}
                    {canDoc && <form action={documentAction} className="inline-form"><Hidden action="delete" id={d.id} member_id={id} /><Submit className="btn btn-sm btn-danger-ghost" confirm="Belge kalıcı olarak silinsin mi?">🗑 Sil</Submit></form>}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="muted">Yüklenmiş belge yok.</p>}
          {canDoc && (
            <details className="add-box">
              <summary className="btn btn-sm">➕ Belge yükle</summary>
              <form action={documentAction} className="form form-grid">
                <Hidden action="add" member_id={id} />
                <label>Belge türü<select name="category">{Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Başlık<input name="title" maxLength={200} placeholder="örn. İlk Yardım Sertifikası 2026" /></label>
                <label>Geçerlilik bitişi (varsa)<input type="date" name="expiry_date" /></label>
                <label>Dosya<input type="file" name="file" required accept=".pdf,image/*,.doc,.docx" /></label>
                <Submit>📤 Yükle</Submit>
              </form>
            </details>
          )}
        </Card>
      )}

      <div className="grid-2">
        <Card title="Görev kayıtları" count={ops.length}>
          {!ops.length ? <p className="muted">Görev kaydı yok.</p> : (
            <ul className="list">{ops.slice(0, 8).map((o) => (
              <li key={o.id}><span>{has(u, 'members.view') || has(u, 'operations.manage') ? <Link href={`/gorevler/${o.id}`}>{o.title}</Link> : o.title}<br />
                <span className="muted small">{OP_KINDS[o.kind] ?? o.kind} · {fmtDate(o.start_at)}{o.task ? ' · ' + o.task : ''}</span></span>
                {o.hours && <span className="badge badge-dark">{Number(o.hours)} sa</span>}</li>
            ))}</ul>
          )}
        </Card>
        <Card title="Zimmetli malzemeler" count={items.length}>
          {!items.length ? <p className="muted">Zimmetli malzeme yok.</p> : (
            <ul className="list">{items.map((i) => (
              <li key={i.id}><span><strong>{i.name}</strong>{i.serial_no && <span className="muted small"> · {i.serial_no}</span>}<br /><span className="muted small">{fmtDate(i.assigned_at)} tarihinden beri</span></span>
                <span className="badge badge-gray">{ITEM_STATUS[i.status]}</span></li>
            ))}</ul>
          )}
        </Card>
      </div>

      {(isSelf || has(u, 'dues.manage')) && dues.length > 0 && (
        <Card title="Aidat durumu">
          <ul className="list">{dues.map((d) => {
            const rest = Number(d.amount) - Number(d.paid);
            return <li key={d.year}><span>{d.year} · {Number(d.amount).toLocaleString('tr-TR')} ₺</span>
              {rest <= 0 ? <span className="badge badge-green">Ödendi</span> : <span className="badge badge-red">Kalan {rest.toLocaleString('tr-TR')} ₺</span>}</li>;
          })}</ul>
        </Card>
      )}

      {att && (
        <Card title="Toplantı katılımı" actions={<span className="muted small">yalnızca yoklama yetkisi olanlar görür</span>}>
          {att.t ? (
            <>
              <div className="att-summary"><span><strong>{att.p}</strong> katıldı</span><span><strong>{att.t - att.p}</strong> katılmadı{att.ex ? ` (${att.ex} mazeretli)` : ''}</span><span><strong>%{Math.round((att.p * 100) / att.t)}</strong> katılım</span></div>
              <progress className="bar" max={100} value={Math.round((att.p * 100) / att.t)} />
            </>
          ) : <p className="muted">Yoklama kaydı yok.</p>}
        </Card>
      )}

      {has(u, 'members.delete') && !isSelf && !m.system_account && !self && (
        <Card title="Kaydı sil" className="danger-zone">
          <p className="muted">Üyenin tüm bilgileri, eğitimleri, belgeleri ve kayıtları kalıcı olarak silinir (KVKK silme talebi). Ayrılan üyeler için genellikle <b>Pasif</b> durumu yeterlidir.</p>
          <form action={deleteMemberAction}><Hidden id={id} /><Submit className="btn btn-danger" confirm={`${m.first_name} ${m.last_name} kalıcı olarak silinecek. Emin misiniz?`}>Üyeyi kalıcı sil</Submit></form>
        </Card>
      )}
    </>
  );
}
