// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function GET() {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('admin_credentials')
    .select('id, username, display_name, phone, email, avatar_url, is_active, created_at, last_login_at')
    .eq('id', me.id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ admin: data });
}
