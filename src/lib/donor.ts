// @ts-nocheck
import { SupabaseClient } from '@supabase/supabase-js';

export async function getOrCreateDonor(supabase: SupabaseClient, user: { id: string; email?: string }) {
  if (!user?.id) return null;

  // 1. Try fetching existing donor profile
  let { data: donor } = await supabase
    .from('donors')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (donor) return donor;

  // 2. Fallback: auto-create donor profile if missing
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .maybeSingle();

  const name = profile?.full_name || user.email?.split('@')[0] || 'Donor Profile';

  const { data: newDonor, error } = await supabase
    .from('donors')
    .insert({
      user_id: user.id,
      org_name: name,
      org_type: 'household',
    })
    .select('*')
    .single();

  if (!error && newDonor) {
    return newDonor;
  }

  // If insert fails due to RLS, try selecting again
  const { data: retryDonor } = await supabase
    .from('donors')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  return retryDonor || null;
}
