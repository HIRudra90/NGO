-- Run this after 001_admin_panel.sql, in the Supabase Dashboard → SQL Editor.
-- Replaces the default "Admin"/"Admin" login with a real credential, and
-- deactivates the old default so it can no longer be used to sign in.

insert into admin_credentials (username, password_hash, display_name)
values (
  'hirudra80@gmail.com',
  'cab62be768b33a0c869d40414f001046:92da29119eb608cb257ab84d7d3fede0c33de0cabbd19a8a541c2f03387ab9847ca62150334fa918ddb50d8fb14d2c678c15a114d6c6915338b3c664369caaa4',
  'Hasidul Islam'
)
on conflict (username) do update set
  password_hash = excluded.password_hash,
  display_name = excluded.display_name,
  is_active = true;

update admin_credentials set is_active = false where username = 'Admin';
