-- Run in the Supabase Dashboard → SQL Editor, after 001-003.
-- Adds an explicit pending/verified/rejected status to ngos (previously just a
-- boolean is_verified, which couldn't distinguish "never reviewed" from "rejected").

alter table ngos add column if not exists verification_status text not null default 'pending';
alter table ngos add column if not exists rejected_at timestamptz;
alter table ngos add column if not exists rejected_by uuid references admin_credentials(id) on delete set null;

-- Backfill from the existing boolean so already-verified NGOs aren't reset to pending.
update ngos set verification_status = 'verified' where is_verified = true and verification_status = 'pending';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'ngos_verification_status_check'
  ) then
    alter table ngos add constraint ngos_verification_status_check
      check (verification_status in ('pending', 'verified', 'rejected'));
  end if;
end $$;
