import 'server-only';

/** Veritabanı şeması. Kurulum ekranı bu SQL'i çalıştırır; tekrar çalıştırmak güvenlidir. */
export const SCHEMA_SQL = /* sql */ `
create table if not exists members (
  id serial primary key,
  member_no varchar(20) unique,
  first_name varchar(80) not null,
  last_name varchar(80) not null,
  tc_enc text,
  tc_hash varchar(64) unique,
  birth_date date,
  gender varchar(10),
  phone varchar(30),
  email varchar(150),
  address text,
  profession varchar(120),
  emergency_name varchar(120),
  emergency_phone varchar(30),
  emergency_relation varchar(60),
  blood_type varchar(10),
  medications_enc text,
  allergies_enc text,
  health_notes_enc text,
  join_date date,
  status varchar(10) not null default 'aktif',
  is_operational boolean not null default false,
  afad_accredited boolean not null default false,
  afad_no varchar(60), afad_date date, afad_expiry date,
  first_aid boolean not null default false,
  first_aid_no varchar(60), first_aid_expiry date,
  radio boolean not null default false,
  radio_class varchar(40), radio_callsign varchar(30), radio_no varchar(60), radio_expiry date,
  driving_license varchar(40),
  photo_key varchar(200),
  notes text,
  availability varchar(20) not null default 'musait',
  availability_note varchar(200),
  availability_until date,
  availability_at timestamptz,
  system_account boolean not null default false,
  username varchar(60) unique,
  password_hash varchar(255),
  login_enabled boolean not null default false,
  must_change_password boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_members_status on members(status);

-- Birimler (Arama Kurtarma, Sağlık, Lojistik…). Rollerden ayrıdır: rol panel yetkisi, birim dernek içi görev yeridir.
create table if not exists units (
  id serial primary key,
  name varchar(80) not null unique,
  description varchar(255),
  leader_id int references members(id) on delete set null,
  sort int not null default 0,
  is_active boolean not null default true
);
-- Destek alanları: üyenin derneğe hangi konularda katkı verebileceği (kendisi seçer)
create table if not exists support_areas (
  id serial primary key,
  name varchar(80) not null unique,
  category varchar(60),
  sort int not null default 0,
  is_active boolean not null default true
);
create table if not exists member_support_areas (
  member_id int not null references members(id) on delete cascade,
  area_id int not null references support_areas(id) on delete cascade,
  primary key (member_id, area_id)
);
alter table members add column if not exists support_note varchar(300);
alter table members add column if not exists weekly_availability jsonb not null default '{}';
alter table members add column if not exists unit_id int references units(id) on delete set null;
create index if not exists ix_members_unit on members(unit_id);

create table if not exists roles (
  id serial primary key,
  name varchar(80) not null,
  description varchar(255),
  permissions jsonb not null default '[]',
  is_system boolean not null default false
);
create table if not exists member_roles (
  member_id int not null references members(id) on delete cascade,
  role_id int not null references roles(id) on delete cascade,
  primary key (member_id, role_id)
);

create table if not exists sessions (
  id varchar(64) primary key,
  member_id int not null references members(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  user_agent varchar(255),
  ip varchar(64)
);
create index if not exists ix_sessions_member on sessions(member_id);

create table if not exists login_attempts (
  id serial primary key,
  username varchar(60) not null,
  ip varchar(64) not null,
  success boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ix_login_attempts on login_attempts(username, created_at);

create table if not exists trainings (
  id serial primary key,
  name varchar(150) not null,
  category varchar(80),
  description text,
  validity_months int,
  is_core boolean not null default false,
  is_active boolean not null default true
);

create table if not exists documents (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  category varchar(30) not null,
  title varchar(200) not null,
  storage_key varchar(255) not null,
  original_name varchar(255) not null,
  mime varchar(100) not null,
  size int not null,
  expiry_date date,
  uploaded_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ix_docs_member on documents(member_id);

create table if not exists member_trainings (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  training_id int not null references trainings(id) on delete cascade,
  completed_date date,
  expiry_date date,
  provider varchar(150),
  hours int,
  certificate_no varchar(80),
  document_id int references documents(id) on delete set null,
  event_id int,
  notes text,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ix_mt_member on member_trainings(member_id);

create table if not exists agreements (
  id serial primary key,
  title varchar(200) not null,
  kind varchar(20) not null,
  version varchar(20),
  description text,
  is_required boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists member_agreements (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  agreement_id int not null references agreements(id) on delete cascade,
  signed_date date not null,
  document_id int references documents(id) on delete set null,
  notes varchar(255),
  recorded_by int references members(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (member_id, agreement_id)
);

alter table agreements add column if not exists body text;
alter table member_agreements add column if not exists method varchar(10) not null default 'elden';
alter table member_agreements add column if not exists signed_at timestamptz;
alter table member_agreements add column if not exists signed_name varchar(120);
alter table member_agreements add column if not exists signature text;
alter table member_agreements add column if not exists sign_ip varchar(64);
alter table member_agreements add column if not exists sign_ua varchar(300);
alter table member_agreements add column if not exists body_hash varchar(64);

create table if not exists member_associations (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  name varchar(200) not null,
  role varchar(120),
  years varchar(40),
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ix_massoc_member on member_associations(member_id);

create table if not exists meetings (
  id serial primary key,
  title varchar(200) not null,
  meeting_date date not null,
  location varchar(150),
  notes text,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists attendance (
  meeting_id int not null references meetings(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  present boolean not null default false,
  excused boolean not null default false,
  primary key (meeting_id, member_id)
);

create table if not exists events (
  id serial primary key,
  title varchar(200) not null,
  category varchar(20) not null default 'diger',
  start_at timestamp not null,
  end_at timestamp,
  all_day boolean not null default false,
  location varchar(200),
  description text,
  rsvp_enabled boolean not null default true,
  capacity int,
  training_id int references trainings(id) on delete set null,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_events_start on events(start_at);
create table if not exists event_rsvps (
  event_id int not null references events(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  status varchar(15) not null,
  attended boolean,
  updated_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

create table if not exists callouts (
  id serial primary key,
  title varchar(200) not null,
  message text,
  location varchar(200),
  meet_point varchar(200),
  meet_at timestamp,
  audience varchar(20) not null default 'operational',
  status varchar(10) not null default 'acik',
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
alter table callouts add column if not exists kind varchar(15) not null default 'olay';
create table if not exists callout_responses (
  callout_id int not null references callouts(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  response varchar(15) not null,
  eta_minutes int,
  note varchar(200),
  updated_at timestamptz not null default now(),
  primary key (callout_id, member_id)
);

create table if not exists operations (
  id serial primary key,
  title varchar(200) not null,
  kind varchar(20) not null default 'operasyon',
  start_at timestamp not null,
  end_at timestamp,
  location varchar(200),
  report text,
  callout_id int references callouts(id) on delete set null,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists operation_members (
  operation_id int not null references operations(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  task varchar(120),
  hours numeric(6,1),
  primary key (operation_id, member_id)
);

create table if not exists inventory_items (
  id serial primary key,
  name varchar(150) not null,
  category varchar(80),
  serial_no varchar(80),
  quantity int not null default 1,
  status varchar(15) not null default 'saglam',
  location varchar(120),
  assigned_to int references members(id) on delete set null,
  assigned_at date,
  last_maintenance date,
  next_maintenance date,
  expiry_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists inventory_log (
  id serial primary key,
  item_id int not null references inventory_items(id) on delete cascade,
  action varchar(30) not null,
  member_id int references members(id) on delete set null,
  note varchar(300),
  actor_id int references members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id serial primary key,
  plate varchar(20) not null,
  name varchar(120),
  model_year int,
  km int,
  status varchar(15) not null default 'hazir',
  inspection_expiry date,
  insurance_expiry date,
  kasko_expiry date,
  next_service_date date,
  next_service_km int,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists vehicle_log (
  id serial primary key,
  vehicle_id int not null references vehicles(id) on delete cascade,
  log_date date not null,
  kind varchar(15) not null,
  km int,
  cost numeric(10,2),
  note varchar(300),
  actor_id int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table vehicle_log add column if not exists liters numeric(8,2);
alter table vehicle_log add column if not exists edited_by int references members(id) on delete set null;
alter table vehicle_log add column if not exists edited_at timestamptz;

create table if not exists dues_years (
  year int primary key,
  amount numeric(10,2) not null
);
create table if not exists dues_payments (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  year int not null,
  amount numeric(10,2) not null,
  paid_at date not null,
  method varchar(20),
  note varchar(200),
  recorded_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ix_dues_member on dues_payments(member_id, year);

create table if not exists announcements (
  id serial primary key,
  title varchar(200) not null,
  body text not null,
  pinned boolean not null default false,
  requires_ack boolean not null default false,
  expires_at date,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists announcement_reads (
  announcement_id int not null references announcements(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, member_id)
);

create table if not exists push_subscriptions (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  endpoint text not null unique,
  p256dh varchar(200) not null,
  auth varchar(100) not null,
  user_agent varchar(255),
  created_at timestamptz not null default now()
);
create table if not exists notifications (
  id serial primary key,
  title varchar(120) not null,
  body varchar(500) not null,
  link varchar(300),
  target varchar(100) not null,
  recipients int not null default 0,
  sent_ok int not null default 0,
  sent_fail int not null default 0,
  created_by int references members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigserial primary key,
  actor_id int references members(id) on delete set null,
  action varchar(60) not null,
  entity varchar(40),
  entity_id int,
  details text,
  ip varchar(64),
  created_at timestamptz not null default now()
);
create index if not exists ix_audit_created on audit_log(created_at);

create table if not exists app_settings (
  key varchar(60) primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table trainings add column if not exists badge_key varchar(200);

-- Giriş davetleri: üyeye WhatsApp ile gönderilen tek kullanımlık "şifreni oluştur" linki
create table if not exists invites (
  id serial primary key,
  token_hash varchar(64) not null unique,
  member_id int not null references members(id) on delete cascade,
  created_by int references members(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ix_invites_member on invites(member_id);

-- Supabase: tablolar yalnızca sunucudan (doğrudan bağlantıyla) erişilir.
-- Satır düzeyi güvenliği açıp hiç politika tanımlamamak, public API (anon key) üzerinden erişimi tamamen kapatır.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
`;
