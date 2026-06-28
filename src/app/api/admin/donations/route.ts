// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { DONATION_DETAIL_SELECT } from '@/lib/admin/donationSelect';

const PAGE_SIZE = 20;

export async function GET(request: Request) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'all';
  const page = parseInt(searchParams.get('page') || '0', 10);

  const supabase = createServiceClient();
  let query = supabase
    .from('donations')
    .select(DONATION_DETAIL_SELECT)
    .order('created_at', { ascending: false })
    .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

  if (status !== 'all') query = query.eq('status', status);

  // Real totals across the *entire* table, independent of whatever status filter/page is
  // currently applied to the list above — otherwise switching tabs makes the other tabs'
  // counts collapse to whatever happens to be in the just-fetched filtered batch.
  const STATUSES = ['available', 'accepted', 'in_transit', 'completed', 'expired', 'cancelled'];
  const [{ data, error }, countResults] = await Promise.all([
    query,
    Promise.all(STATUSES.map(s => supabase.from('donations').select('*', { count: 'exact', head: true }).eq('status', s))),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const statusCounts = STATUSES.reduce((acc, s, i) => {
    acc[s] = countResults[i].count || 0;
    return acc;
  }, {} as Record<string, number>);

  return NextResponse.json({ donations: data, statusCounts });
}
