// @ts-nocheck
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin/session';

export async function POST() {
  const admin = await getCurrentAdmin();
  if (admin) {
    const supabase = createServiceClient();
    await supabase.from('admin_logs').insert({
      admin_id: admin.id,
      admin_username: admin.username,
      action: 'logout',
      detail: 'Admin signed out',
    });
  }

  cookies().delete(ADMIN_SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
