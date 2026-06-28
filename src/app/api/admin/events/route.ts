// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// Public endpoint — called by the donor/NGO signup flow (not an admin) to drop a system
// event into the admin activity feed. Intentionally narrow: only these two action types,
// no free-form admin_id, so it can't be used to forge arbitrary log entries.
const ALLOWED_ACTIONS = new Set(['donor_signup', 'ngo_signup']);

export async function POST(request: Request) {
  const { action, entity_id, detail } = await request.json();
  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ error: 'Unsupported event type.' }, { status: 400 });
  }

  const supabase = createServiceClient();
  await supabase.from('admin_logs').insert({
    admin_id: null,
    admin_username: null,
    action,
    entity_type: action === 'ngo_signup' ? 'ngos' : 'donors',
    entity_id: entity_id || null,
    detail: detail || null,
  });

  return NextResponse.json({ ok: true });
}
