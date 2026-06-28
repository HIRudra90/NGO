-- FoodLink Admin Panel migration
-- Run this once in the Supabase Dashboard → SQL Editor (or via `supabase db push`
-- if you have the CLI linked). Safe to re-run — every statement is idempotent.

-- 1. Admin credentials — completely separate from Supabase Auth / profiles.
--    password_hash format: "<saltHex>:<scryptHashHex>" (Node crypto.scryptSync, 64 bytes).
create table if not exists admin_credentials (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references admin_credentials(id) on delete set null,
  last_login_at timestamptz
);

-- Seed the default account: username "Admin", password "Admin".
-- (Hash pre-computed with the exact same scrypt scheme the app verifies against.)
insert into admin_credentials (username, password_hash, display_name)
values (
  'Admin',
  'd19ec0e6b303ebbac5a4997c7b7937de:175e0f95706a59e4dd8c8653dcd05ef697c19363a424cb00a042844112d8020a55acf4808b40303483f946e09f2c71ec029d5f1be08695f33c3dab838cdce4e7',
  'Default Admin'
)
on conflict (username) do nothing;

-- 2. Admin activity log — every action an admin takes, plus a feed of donor/NGO-side
--    events admins should know about (pending NGO signups, new flags, etc).
create table if not exists admin_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references admin_credentials(id) on delete set null,
  admin_username text,
  action text not null,
  entity_type text,
  entity_id uuid,
  detail text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_logs_created_at_idx on admin_logs (created_at desc);
create index if not exists admin_logs_is_read_idx on admin_logs (is_read);

-- 3. NGO verification audit trail.
alter table ngos add column if not exists verified_at timestamptz;
alter table ngos add column if not exists verified_by uuid references admin_credentials(id) on delete set null;

-- 4. Lock these tables down to the service role only — the app talks to them
--    exclusively through the server-side service-role client, never the anon/browser key.
alter table admin_credentials enable row level security;
alter table admin_logs enable row level security;

drop policy if exists "service role only" on admin_credentials;
create policy "service role only" on admin_credentials
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "service role only" on admin_logs;
create policy "service role only" on admin_logs
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
