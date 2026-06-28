// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function GET() {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const [{ data: ngos, error }, { data: pickups }, { data: volunteers }] = await Promise.all([
    supabase.from('ngos').select('*, profiles(full_name, phone, is_active)').order('created_at', { ascending: false }),
    supabase.from('pickups').select('ngo_id, status, rating, donations(quantity_kg)'),
    supabase.from('volunteers').select('ngo_id'),
  ]);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Real per-NGO stats — total/delivered pickups, kg actually collected, average donor
  // rating, and volunteer headcount — computed here rather than trusting any cached column.
  const statsByNgo = new Map<string, { totalPickups: number; delivered: number; kg: number; ratings: number[] }>();
  (pickups || []).forEach(p => {
    const s = statsByNgo.get(p.ngo_id) || { totalPickups: 0, delivered: 0, kg: 0, ratings: [] };
    s.totalPickups += 1;
    if (p.status === 'delivered') {
      s.delivered += 1;
      s.kg += p.donations?.quantity_kg || 0;
    }
    if (p.rating != null) s.ratings.push(p.rating);
    statsByNgo.set(p.ngo_id, s);
  });

  const volunteerCountByNgo = new Map<string, number>();
  (volunteers || []).forEach(v => volunteerCountByNgo.set(v.ngo_id, (volunteerCountByNgo.get(v.ngo_id) || 0) + 1));

  const enriched = (ngos || []).map(ngo => {
    const s = statsByNgo.get(ngo.id);
    const avgRating = s && s.ratings.length ? s.ratings.reduce((a, b) => a + b, 0) / s.ratings.length : null;
    return {
      ...ngo,
      stats: {
        totalPickups: s?.totalPickups || 0,
        delivered: s?.delivered || 0,
        kg: Math.round((s?.kg || 0) * 10) / 10,
        avgRating: avgRating ? Math.round(avgRating * 10) / 10 : null,
        ratingCount: s?.ratings.length || 0,
        volunteers: volunteerCountByNgo.get(ngo.id) || 0,
      },
    };
  });

  return NextResponse.json({ ngos: enriched });
}
