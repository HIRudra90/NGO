// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { hashPassword } from '@/lib/admin/passwords';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { username, password, display_name, is_active, phone, email } = await request.json();
  const supabase = createServiceClient();

  // Disabling your own account or the last remaining admin would lock everyone out.
  if (is_active === false) {
    if (params.id === me.id) {
      return NextResponse.json({ error: "You can't deactivate your own account." }, { status: 400 });
    }
    const { count } = await supabase
      .from('admin_credentials').select('id', { count: 'exact', head: true }).eq('is_active', true);
    if ((count ?? 0) <= 1) {
      return NextResponse.json({ error: 'At least one active admin account must remain.' }, { status: 400 });
    }
  }

  const update: Record<string, unknown> = {};
  if (username?.trim()) update.username = username.trim();
  if (display_name !== undefined) update.display_name = display_name?.trim() || null;
  if (phone !== undefined) update.phone = phone?.trim() || null;
  if (email !== undefined) update.email = email?.trim() || null;
  if (typeof is_active === 'boolean') update.is_active = is_active;
  if (password) {
    if (password.length < 4) {
      return NextResponse.json({ error: 'Password must be at least 4 characters.' }, { status: 400 });
    }
    update.password_hash = hashPassword(password);
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from('admin_credentials')
    .update(update)
    .eq('id', params.id)
    .select('id, username, display_name, phone, email, avatar_url, is_active')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: password ? 'change_password' : 'update_admin',
    entity_type: 'admin_credentials',
    entity_id: params.id,
    detail: password
      ? `Password changed for "${updated.username}"${params.id === me.id ? ' (self)' : ''}`
      : `Updated admin account "${updated.username}"`,
  });

  return NextResponse.json({ admin: updated });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  if (params.id === me.id) {
    return NextResponse.json({ error: "You can't delete your own account while signed in." }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: target } = await supabase.from('admin_credentials').select('username, is_active').eq('id', params.id).maybeSingle();

  // Deleting an already-inactive account never reduces the active count, so only guard
  // the case where the target itself is currently active.
  if (target?.is_active) {
    const { count } = await supabase
      .from('admin_credentials').select('id', { count: 'exact', head: true }).eq('is_active', true);
    if ((count ?? 0) <= 1) {
      return NextResponse.json({ error: 'At least one active admin account must remain.' }, { status: 400 });
    }
  }

  const { error } = await supabase.from('admin_credentials').delete().eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'delete_admin',
    entity_type: 'admin_credentials',
    entity_id: params.id,
    detail: `Removed admin account "${target?.username ?? params.id}"`,
  });

  return NextResponse.json({ ok: true });
}
