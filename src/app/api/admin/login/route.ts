// @ts-nocheck
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/server';
import { verifyPassword } from '@/lib/admin/passwords';
import { signAdminSession, ADMIN_SESSION_COOKIE, ADMIN_SESSION_TTL_SECONDS } from '@/lib/admin/session';

export async function POST(request: Request) {
  const { username, password } = await request.json();

  if (!username || !password) {
    return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: admin } = await supabase
    .from('admin_credentials')
    .select('id, username, password_hash, is_active')
    .eq('username', username.trim())
    .maybeSingle();

  // Same generic error whether the username doesn't exist or the password is wrong —
  // don't let the response reveal which one it was.
  if (!admin || !admin.is_active || !verifyPassword(password, admin.password_hash)) {
    return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
  }

  const token = await signAdminSession({ id: admin.id, username: admin.username });

  cookies().set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });

  await supabase.from('admin_credentials').update({ last_login_at: new Date().toISOString() }).eq('id', admin.id);
  await supabase.from('admin_logs').insert({
    admin_id: admin.id,
    admin_username: admin.username,
    action: 'login',
    detail: 'Admin signed in',
  });

  return NextResponse.json({ ok: true, admin: { id: admin.id, username: admin.username } });
}
