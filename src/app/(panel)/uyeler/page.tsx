import Link from 'next/link';
import { requirePerm, has } from '@/lib/auth';
import { sql } from '@/lib/db';
import { blindIndex } from '@/lib/crypto';
import { BASE, AVAILABILITY } from '@/lib/util';
import { PageHead, Avail, AvatarAfad } from '@/components/ui';

export const metadata = { title: 'Üyeler' };

type SP = { q?: string; status?: string; op?: string; lic?: string; training?: string; avail?: string; birim?: string; alan?: string };

export default async function MembersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requirePerm('members.view');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const conds = [sql`not m.system_account`];
  if (q) {
    const digits = q.replace(/\D/g, '');
    if (digits.length === 11 && has(u, 'members.sensitive')) conds.push(sql`m.tc_hash = ${blindIndex(digits)}`);
    else {
      const like = '%' + q + '%';
      conds.push(sql`(m.first_name ilike ${like} or m.last_name ilike ${like} or (m.first_name || ' ' || m.last_name) ilike ${like} or m.member_no ilike ${like} or m.phone ilike ${like} or un.name ilike ${like})`);
    }
  }
  if (sp.status === 'aktif' || sp.status === 'pasif') conds.push(sql`m.status = ${sp.status}`);
  if (sp.op === '1') conds.push(sql`m.is_operational`);
  if (sp.op === '0') conds.push(sql`not m.is_operational`);
  if (sp.lic === 'afad') conds.push(sql`m.afad_accredited`);
  if (sp.lic === 'ilkyardim') conds.push(sql`m.first_aid`);
  if (sp.lic === 'telsiz') conds.push(sql`m.radio`);
  if (sp.birim === '0') conds.push(sql`m.unit_id is null`);
  else if (Number(sp.birim)) conds.push(sql`m.unit_id = ${Number(sp.birim)}`);
  if (Number(sp.alan)) conds.push(sql`exists (select 1 from member_support_areas x where x.member_id = m.id and x.area_id = ${Number(sp.alan)})`);
  if (sp.avail && AVAILABILITY[sp.avail]) conds.push(sql`m.availability = ${sp.avail}`);
  if (Number(sp.training)) conds.push(sql`exists (select 1 from member_trainings mt where mt.member_id = m.id and mt.training_id = ${Number(sp.training)})`);
  const where = conds.reduce((a, c) => sql`${a} and ${c}`);

  const list = await sql`select m.*, un.name as unit_name, (select count(*)::int from member_trainings mt where mt.member_id = m.id) as tcount
    from members m left join units un on un.id = m.unit_id where ${where} order by m.status, m.first_name, m.last_name`;
  const trainings = await sql`select id, name from trainings order by name`;
  const units = await sql`select id, name from units order by sort, name`;
  const areas = await sql`select id, name from support_areas where is_active order by sort, name`;
  const filtered = Object.values(sp).some(Boolean);

  return (
    <>
      <PageHead title="Üyeler" sub={`Derneğin tüm üyeleri (${list.length} kişi). Bir üyeye dokunup bilgilerini görün veya düzenleyin.`}>
        {has(u, 'export') && <a className="btn btn-ghost" href={`${BASE}/api/export`}>CSV indir</a>}
        {has(u, 'members.import') && <Link className="btn" href="/uyeler/aktar">📥 Excel'den üye yükle</Link>}
        {has(u, 'members.edit') && <Link className="btn btn-primary" href="/uyeler/yeni">➕ Yeni üye ekle</Link>}
      </PageHead>
      <form className="filters card" method="get">
        <input type="search" name="q" defaultValue={q} placeholder={`Ad, soyad, üye no, telefon${has(u, 'members.sensitive') ? ', TC' : ''}…`} />
        <select name="status" defaultValue={sp.status ?? ''}><option value="">Tüm durumlar</option><option value="aktif">Aktif</option><option value="pasif">Pasif</option></select>
        <select name="op" defaultValue={sp.op ?? ''}><option value="">Operasyonel / değil</option><option value="1">Operasyonel</option><option value="0">Operasyonel değil</option></select>
        <select name="avail" defaultValue={sp.avail ?? ''}><option value="">Tüm müsaitlik</option>{Object.entries(AVAILABILITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="birim" defaultValue={sp.birim ?? ''}><option value="">Tüm birimler</option>{units.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="0">Birimi olmayanlar</option></select>
        <select name="alan" defaultValue={sp.alan ?? ''}><option value="">Tüm destek alanları</option>{areas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select name="lic" defaultValue={sp.lic ?? ''}><option value="">Tüm lisanslar</option><option value="afad">AFAD akrediteli</option><option value="ilkyardim">İlk yardım lisanslı</option><option value="telsiz">Telsiz lisanslı</option></select>
        <select name="training" defaultValue={sp.training ?? '0'}><option value="0">Tüm eğitimler</option>{trainings.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <button className="btn">🔍 Filtrele</button>
        {filtered && <Link className="btn btn-ghost" href="/uyeler">Temizle</Link>}
      </form>
      <div className="member-grid">
        {list.map((m) => (
          <Link key={m.id} className={`member-card ${m.status === 'pasif' ? 'is-passive' : ''}`} href={`/uyeler/${m.id}`}>
            <AvatarAfad m={m as any} />
            <div className="mc-body">
              <strong>{m.first_name} {m.last_name}</strong>
              <span className="muted small">{m.member_no ? `No: ${m.member_no} · ` : ''}{m.unit_name || 'Birim atanmamış'}</span>
              <span className="tags">
                <span className={`badge ${m.status === 'aktif' ? 'badge-green' : 'badge-gray'}`}>{m.status === 'aktif' ? 'Aktif' : 'Pasif'}</span>
                {m.is_operational && <span className="badge badge-yellow">Operasyonel</span>}
                
                {has(u, 'members.sensitive') && m.blood_type && <span className="badge badge-red">{m.blood_type}</span>}
              </span>
              <Avail v={m.availability} />
            </div>
            <span className="mc-count" title="Eğitim sayısı">{m.tcount}<small>eğitim</small></span>
          </Link>
        ))}
        {!list.length && <p className="muted card">Kriterlere uyan üye bulunamadı.</p>}
      </div>
    </>
  );
}
