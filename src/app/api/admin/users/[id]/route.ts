// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { is_active } = await request.json();
  const supabase = createServiceClient();

  const { data: target } = await supabase.from('profiles').select('full_name, role').eq('id', params.id).maybeSingle();
  if (target?.role === 'admin') {
    return NextResponse.json({ error: "Donor/NGO admin actions don't apply to admin profiles." }, { status: 400 });
  }

  const { error } = await supabase.from('profiles').update({ is_active }).eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: is_active ? 'activate_user' : 'deactivate_user',
    entity_type: 'profiles',
    entity_id: params.id,
    detail: `${is_active ? 'Activated' : 'Deactivated'} ${target?.role ?? 'user'} "${target?.full_name ?? params.id}"`,
  });

  return NextResponse.json({ ok: true });
}
