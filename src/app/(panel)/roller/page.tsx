import Link from 'next/link';
import { requirePerm } from '@/lib/auth';
import { sql } from '@/lib/db';
import { PERMISSIONS } from '@/lib/perms';
import { Card, PageHead, Hidden } from '@/components/ui';
import { Submit } from '@/components/client';
import { saveRoleAction, deleteRoleAction } from './actions';

export const metadata = { title: 'Roller ve Yetkiler' };

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ duzenle?: string }> }) {
  await requirePerm('roles.manage');
  const edit = Number((await searchParams).duzenle) || 0;
  const roles = await sql`select r.*, (select count(*)::int from member_roles mr join members m on m.id = mr.member_id where mr.role_id = r.id and not m.system_account) as members
    from roles r order by r.is_system desc, r.name`;
  const e = roles.find((r) => r.id === edit && !r.is_system);
  const eperms = new Set<string>(e?.permissions ?? []);
  return (
    <>
      <PageHead title="Kim Neyi Görebilir? (Yetkiler)" sub="Her rolün panelde neleri yapabileceği. Bir üyeye rol vermek için üye kartında 'Giriş ve yetkiler'e basın." />
      <div className="grid-2">
        <Card title="Roller">
          {roles.map((r) => (
            <div key={r.id} className="role-row">
              <div><b>{r.name}</b> {r.is_system && <span className="badge badge-dark">Sistem</span>} <span className="muted small">· {r.members} üye</span>
                <br /><span className="muted small">{r.description}</span>
                <div className="tags">{r.is_system ? <span className="chip">Tüm yetkiler</span> : (r.permissions as string[]).map((p) => <span key={p} className="chip" title={(PERMISSIONS as any)[p]}>{p}</span>)}</div>
              </div>
              {!r.is_system && <div className="nowrap"><Link className="btn btn-sm btn-ghost" href={`/roller?duzenle=${r.id}`}>✏️ Düzenle</Link>
                <form action={deleteRoleAction} className="inline"><Hidden id={r.id} /><Submit className="btn btn-sm btn-danger-ghost" confirm={`“${r.name}” rolü silinsin mi? Üyelerden de kaldırılır.`}>🗑 Sil</Submit></form></div>}
            </div>
          ))}
        </Card>
        <Card title={e ? `Düzenle: ${e.name}` : 'Yeni rol'}>
          <form action={saveRoleAction} className="form" key={edit}>
            <Hidden id={e?.id ?? 0} />
            <label>Rol adı *<input name="name" required maxLength={80} defaultValue={e?.name ?? ''} /></label>
            <label>Açıklama<input name="description" maxLength={255} defaultValue={e?.description ?? ''} /></label>
            <fieldset className="perm-list"><legend>Yetkiler</legend>
              {Object.entries(PERMISSIONS).map(([k, v]) => (
                <label key={k} className="check"><input type="checkbox" name="perms" value={k} defaultChecked={eperms.has(k)} /> <span>{v} <span className="muted small">({k})</span></span></label>
              ))}
            </fieldset>
            <div className="actions"><Submit>💾 Kaydet</Submit>{e && <Link className="btn btn-ghost" href="/roller">Vazgeç</Link>}</div>
          </form>
        </Card>
      </div>
    </>
  );
}
