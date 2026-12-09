'use server';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { setAppState } from '@/lib/settings';
import { makeBackup } from '@/lib/backup';

async function admin() {
  const u = await requireUser();
  if (!u.isAdmin) redirect('/?err=' + encodeURIComponent('Bu sayfa yalnızca sistem yöneticisi içindir.'));
  return u;
}

export async function toggleAppAction(fd: FormData) {
  const u = await admin();
  const enabled = fd.get('enabled') === '1';
  await setAppState(enabled, `${u.first_name} ${u.last_name}`, String(fd.get('message') ?? ''));
  await audit(enabled ? 'app.enable' : 'app.disable', 'system', null, String(fd.get('message') ?? ''));
  redirect('/sistem?ok=' + encodeURIComponent(enabled ? 'Uygulama açıldı.' : 'Uygulama kapatıldı. Yalnızca sistem yöneticisi giriş yapabilir.'));
}

export async function backupNowAction() {
  await admin();
  const r = await makeBackup('manuel');
  await audit('backup.create', 'system', null, `${r.name} (${r.size} bayt)`);
  redirect('/sistem?ok=' + encodeURIComponent(`Yedek alındı: ${r.name}`));
}
