// @ts-nocheck
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/server';

const ENTITY_TYPES = new Set(['donor', 'ngo', 'donation']);

// Donor/NGO-facing — any signed-in user can report a donor, NGO, or donation. Goes through
// the service client (not the user's own anon-key client) because the `flags` table is
// moderation data; we don't want to depend on RLS allowing arbitrary inserts from the browser.
export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please sign in to report something.' }, { status: 401 });

  const { entity_type, entity_id, reason } = await request.json();

  if (!ENTITY_TYPES.has(entity_type) || !entity_id) {
    return NextResponse.json({ error: 'Invalid report target.' }, { status: 400 });
  }
  const trimmedReason = (reason || '').trim();
  if (trimmedReason.length < 10) {
    return NextResponse.json({ error: 'Please describe the issue in at least 10 characters.' }, { status: 400 });
  }
  if (trimmedReason.length > 1000) {
    return NextResponse.json({ error: 'Please keep the description under 1000 characters.' }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: flag, error } = await service
    .from('flags')
    .insert({ reported_by: user.id, entity_type, entity_id, reason: trimmedReason })
    .select('id')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Surface it in the admin Activity Log feed immediately, same as donor/NGO signup events.
  await service.from('admin_logs').insert({
    admin_id: null,
    admin_username: null,
    action: 'flag_created',
    entity_type,
    entity_id,
    detail: `New ${entity_type} report: "${trimmedReason.slice(0, 120)}${trimmedReason.length > 120 ? '…' : ''}"`,
  });

  return NextResponse.json({ ok: true, id: flag.id });
}
