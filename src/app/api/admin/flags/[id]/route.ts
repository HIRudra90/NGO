// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { status, admin_note } = await request.json();
  const supabase = createServiceClient();

  const { error } = await supabase.from('flags').update({ status, admin_note: admin_note || null }).eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'update_flag',
    entity_type: 'flags',
    entity_id: params.id,
    detail: `Marked flag ${status}${admin_note ? ` — "${admin_note}"` : ''}`,
  });

  return NextResponse.json({ ok: true });
}
