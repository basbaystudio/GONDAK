import 'server-only';
import * as webpush from 'web-push';
import { sql } from './db';
import { enc, dec } from './crypto';
import { getSetting, setSetting } from './settings';

type Keys = { publicKey: string; privateKey: string };

/** VAPID anahtarları ilk kullanımda üretilir ve veritabanında (özel anahtar şifreli) saklanır */
export async function vapidKeys(): Promise<Keys> {
  const s = await getSetting<{ publicKey: string; privateEnc: string } | null>('vapid', null);
  if (s) return { publicKey: s.publicKey, privateKey: dec(s.privateEnc)! };
  const k = webpush.generateVAPIDKeys();
  await setSetting('vapid', { publicKey: k.publicKey, privateEnc: enc(k.privateKey) });
  return k;
}

export async function pushToMembers(memberIds: number[], title: string, body: string, url: string, opts: { urgent?: boolean; tag?: string } = {}) {
  if (!memberIds.length) return { ok: 0, fail: 0 };
  const keys = await vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:info@dijispark.com', keys.publicKey, keys.privateKey);
  const subs = await sql`select * from push_subscriptions where member_id = any(${memberIds})`;
  const payload = JSON.stringify({ title, body, url, tag: opts.tag || 'gondak-' + Date.now(), urgent: !!opts.urgent });
  let ok = 0, fail = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: opts.urgent ? 'high' : 'normal' });
      ok++;
    } catch (e: any) {
      fail++;
      if ([400, 403, 404, 410].includes(e?.statusCode)) await sql`delete from push_subscriptions where id = ${s.id}`;
    }
  }));
  return { ok, fail };
}

/** Bildirim gönderir ve geçmişe kaydeder */
export async function notifyAndLog(memberIds: number[], title: string, body: string, link: string, target: string, createdBy: number | null, urgent = false) {
  const { BASE } = await import('./util');
  const url = BASE + link;
  const r = await pushToMembers(memberIds, title, body, url, { urgent });
  await sql`insert into notifications (title, body, link, target, recipients, sent_ok, sent_fail, created_by)
    values (${title.slice(0, 120)}, ${body.slice(0, 500)}, ${url}, ${target.slice(0, 100)}, ${memberIds.length}, ${r.ok}, ${r.fail}, ${createdBy})`;
  return r;
}

export async function unitMemberIds(unitId: number, operationalOnly = false): Promise<number[]> {
  const rows = await sql`select id from members where login_enabled and status = 'aktif' and unit_id = ${unitId} ${operationalOnly ? sql`and is_operational` : sql``}`;
  return rows.map((r) => r.id);
}

export async function activeMemberIds(filter: 'active' | 'operational' | 'all' = 'active'): Promise<number[]> {
  const rows = filter === 'all'
    ? await sql`select id from members where login_enabled`
    : filter === 'operational'
      ? await sql`select id from members where login_enabled and status = 'aktif' and is_operational`
      : await sql`select id from members where login_enabled and status = 'aktif'`;
  return rows.map((r) => r.id);
}
