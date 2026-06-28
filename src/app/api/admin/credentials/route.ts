// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { hashPassword } from '@/lib/admin/passwords';

export async function GET() {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('admin_credentials')
    .select('id, username, display_name, phone, email, avatar_url, is_active, created_at, last_login_at')
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ admins: data });
}

export async function POST(request: Request) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { username, password, display_name } = await request.json();
  if (!username?.trim() || !password || password.length < 4) {
    return NextResponse.json({ error: 'Username and a password (min 4 characters) are required.' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: existing } = await supabase
    .from('admin_credentials').select('id').eq('username', username.trim()).maybeSingle();
  if (existing) {
    return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
  }

  const { data: created, error } = await supabase
    .from('admin_credentials')
    .insert({
      username: username.trim(),
      password_hash: hashPassword(password),
      display_name: display_name?.trim() || null,
      created_by: me.id,
    })
    .select('id, username, display_name, is_active, created_at')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'create_admin',
    entity_type: 'admin_credentials',
    entity_id: created.id,
    detail: `Created admin account "${created.username}"`,
  });

  return NextResponse.json({ admin: created });
}
