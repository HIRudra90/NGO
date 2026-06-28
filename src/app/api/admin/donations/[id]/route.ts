// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { DONATION_DETAIL_SELECT } from '@/lib/admin/donationSelect';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const { data, error } = await supabase.from('donations').select(DONATION_DETAIL_SELECT).eq('id', params.id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Donation not found.' }, { status: 404 });

  return NextResponse.json({ donation: data });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { status } = await request.json();
  if (status !== 'cancelled') {
    return NextResponse.json({ error: 'Only cancelling is supported here.' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: target } = await supabase.from('donations').select('food_name').eq('id', params.id).maybeSingle();
  const { error } = await supabase.from('donations').update({ status: 'cancelled' }).eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'cancel_donation',
    entity_type: 'donations',
    entity_id: params.id,
    detail: `Cancelled donation "${target?.food_name ?? params.id}"`,
  });

  return NextResponse.json({ ok: true });
}
