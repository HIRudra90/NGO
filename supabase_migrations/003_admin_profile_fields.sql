-- Run in the Supabase Dashboard → SQL Editor, after 001 and 002.
-- Adds per-admin profile fields (name already exists as display_name).

alter table admin_credentials add column if not exists phone text;
alter table admin_credentials add column if not exists email text;
alter table admin_credentials add column if not exists avatar_url text;
