import 'server-only';
import postgres from 'postgres';

const asText = { serialize: (x: unknown) => x as string, parse: (x: string) => x };

declare global {
  // eslint-disable-next-line no-var
  var __gondakSql: postgres.Sql | undefined;
}

/**
 * Supabase "transaction" havuzu (6543) aynı bağlantıdan art arda giden sorguların
 * cevaplarını karıştırabiliyor; sayfalar sonsuza kadar bekliyordu. Aynı adresteki
 * "session" havuzu (5432) normal bir veritabanı bağlantısı gibi davranır.
 */
function sessionPooler(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.hostname.endsWith('pooler.supabase.com') && u.port === '6543') u.port = '5432';
    return u.toString();
  } catch {
    return raw;
  }
}

function create() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL tanımlı değil');
  const url = sessionPooler(raw);
  const local = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, {
    // Her bağlantıda aynı anda tek sorgu: cevaplar asla karışmaz (tip tanımında yok ama destekleniyor)
    ...({ max_pipeline: 1 } as {}),
    max: local ? 10 : 2,
    // Sunucusuz ortamda bağlantılar uyutulup uyandırılır: bayat bağlantıyı uzun tutma,
    // bağlanamazsa sonsuza kadar bekleme.
    idle_timeout: 10,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    onnotice: () => {}, // "already exists, skipping" gibi bilgi mesajlarını kayda yazma
    prepare: false, // Supabase transaction pooler (6543) ile uyumlu
    ssl: local ? false : 'require',
    // Tarih/saat alanlarını metin olarak al (saat dilimi kaymalarını önler)
    types: {
      date: { to: 1082, from: [1082], ...asText },
      timestamp: { to: 1114, from: [1114], ...asText },
      timestamptz: { to: 1184, from: [1184], ...asText },
      numeric: { to: 1700, from: [1700], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) },
      bigint: { to: 20, from: [20], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) },
    },
    connection: { TimeZone: 'Europe/Istanbul', statement_timeout: 20000, lock_timeout: 5000 } as any,
  });
}

function real(): postgres.Sql {
  return globalThis.__gondakSql ?? (globalThis.__gondakSql = create());
}

/** Bağlantı ilk sorguda açılır; derleme sırasında DATABASE_URL gerekmez. */
export const sql = new Proxy(function () {} as unknown as postgres.Sql, {
  apply: (_t, _this, args) => (real() as any)(...args),
  get: (_t, prop) => {
    const v = (real() as any)[prop];
    return typeof v === 'function' ? v.bind(real()) : v;
  },
}) as postgres.Sql;

export type Row = Record<string, any>;
