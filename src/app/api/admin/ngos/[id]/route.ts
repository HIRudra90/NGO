// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { action } = await request.json();
  if (!['verify', 'reject', 'pending'].includes(action)) {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: target } = await supabase.from('ngos').select('org_name').eq('id', params.id).maybeSingle();

  // is_verified stays in sync with verification_status — donor-facing pages (the NGO map,
  // donation-posting NGO picker) still key off the boolean and shouldn't need to change.
  const update =
    action === 'verify'
      ? { verification_status: 'verified', is_verified: true, verified_at: new Date().toISOString(), verified_by: me.id, rejected_at: null, rejected_by: null }
      : action === 'reject'
        ? { verification_status: 'rejected', is_verified: false, rejected_at: new Date().toISOString(), rejected_by: me.id, verified_at: null, verified_by: null }
        : { verification_status: 'pending', is_verified: false, verified_at: null, verified_by: null, rejected_at: null, rejected_by: null };

  const { error } = await supabase.from('ngos').update(update).eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const actionLabel = { verify: 'verify_ngo', reject: 'reject_ngo', pending: 'revoke_ngo' }[action];
  const detailLabel = { verify: 'Verified', reject: 'Rejected', pending: 'Reverted to pending for' }[action];
  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: actionLabel,
    entity_type: 'ngos',
    entity_id: params.id,
    detail: `${detailLabel} NGO "${target?.org_name ?? params.id}"`,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const { data: target } = await supabase.from('ngos').select('org_name, user_id').eq('id', params.id).maybeSingle();
  if (!target) return NextResponse.json({ error: 'NGO not found.' }, { status: 404 });

  // Pickup/volunteer history references this NGO — deleting it would either orphan or
  // (if a FK has no ON DELETE rule) be rejected by the database. Either way, don't delete
  // an NGO with pickup history out from under existing records; surface that clearly instead.
  const { count: pickupCount } = await supabase
    .from('pickups').select('id', { count: 'exact', head: true }).eq('ngo_id', params.id);
  if ((pickupCount ?? 0) > 0) {
    return NextResponse.json({
      error: `This NGO has ${pickupCount} pickup${pickupCount === 1 ? '' : 's'} on record and can't be deleted. Reject or deactivate it instead to preserve donation history.`,
    }, { status: 400 });
  }

  await supabase.from('volunteers').delete().eq('ngo_id', params.id);

  const { error: ngoError } = await supabase.from('ngos').delete().eq('id', params.id);
  if (ngoError) return NextResponse.json({ error: ngoError.message }, { status: 500 });

  await supabase.from('profiles').delete().eq('id', target.user_id);
  await supabase.auth.admin.deleteUser(target.user_id).catch(() => {});

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'delete_ngo',
    entity_type: 'ngos',
    entity_id: params.id,
    detail: `Deleted NGO account "${target.org_name}"`,
  });

  return NextResponse.json({ ok: true });
}
