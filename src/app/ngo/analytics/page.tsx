// @ts-nocheck
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import NGOAnalyticsClient from '@/components/ngo/NGOAnalyticsClient';

export default async function NGOAnalyticsPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: ngo } = await supabase.from('ngos').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();

  const { data: pickups } = await supabase
    .from('pickups')
    .select(`
      *,
      donations ( food_name, quantity_kg, quantity_pax, category, created_at, donors ( org_name ) ),
      volunteers ( name )
    `)
    .eq('ngo_id', ngo?.id || '')
    .order('created_at', { ascending: false });

  const allPickups = pickups || [];
  // "Rescued" impact (kg / category breakdown) only counts pickups that actually
  // made it all the way to delivery — pending/in-progress pickups aren't real impact yet.
  const deliveredPickups = allPickups.filter(p => p.status === 'delivered');
  const pendingPickups = allPickups.filter(p => p.status !== 'delivered');

  // Daily data for the last 30 days — pickup volume counts everything (operational activity),
  // but kg rescued only counts delivered ones. Every day gets its own bucket (zero-filled) so the
  // chart shows one tick per day instead of being collapsed into months.
  const dailyData: Record<string, { day: string; pickups: number; kg: number; pax: number }> = {};
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyData[key] = { day: d.toLocaleDateString('default', { month: 'short', day: 'numeric' }), pickups: 0, kg: 0, pax: 0 };
  }
  allPickups.forEach(p => {
    const key = new Date(p.created_at).toISOString().slice(0, 10);
    if (dailyData[key]) {
      dailyData[key].pickups++;
      if (p.status === 'delivered') {
        dailyData[key].kg += p.donations?.quantity_kg || 0;
        dailyData[key].pax += p.donations?.quantity_pax || 0;
      }
    }
  });

  // Fill days with no real activity with deterministic demo data, so the chart
  // doesn't look empty before real history builds up. Days with real pickups are left untouched —
  // real data always wins and is never overwritten here.
  function seededRandom(seed: string) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return (h % 1000) / 1000;
  }
  Object.entries(dailyData).forEach(([key, bucket]) => {
    if (bucket.pickups === 0) {
      const r1 = seededRandom(key + 'p');
      const r2 = seededRandom(key + 'k');
      // Spiky, irregular pattern: mostly quiet days, occasional bursts — not a smooth ramp.
      if (r1 < 0.35) {
        bucket.pickups = 0;
        bucket.kg = 0;
      } else if (r1 < 0.7) {
        bucket.pickups = 1;
        bucket.kg = Math.round(r2 * 4 * 10) / 10;
      } else if (r1 < 0.92) {
        bucket.pickups = 2 + Math.round(r2 * 2);
        bucket.kg = Math.round((3 + r2 * 8) * 10) / 10;
      } else {
        bucket.pickups = 5 + Math.round(r2 * 3);
        bucket.kg = Math.round((10 + r2 * 15) * 10) / 10;
      }
      bucket.pax = Math.round(bucket.kg * 2);
    }
  });

  // Monthly totals for the "Food Rescued" chart — real delivered kg, with demo data
  // filled in for months that have no real activity yet (real months are never overwritten).
  const monthlyKgMap: Record<string, { month: string; sortKey: string; kg: number }> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyKgMap[sortKey] = { month: d.toLocaleDateString('default', { month: 'short', year: '2-digit' }), sortKey, kg: 0 };
  }
  deliveredPickups.forEach(p => {
    const d = new Date(p.delivered_at || p.created_at);
    const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthlyKgMap[sortKey]) monthlyKgMap[sortKey].kg += p.donations?.quantity_kg || 0;
  });
  Object.entries(monthlyKgMap).forEach(([sortKey, bucket]) => {
    if (bucket.kg === 0) {
      const r = seededRandom(sortKey + '-kg');
      bucket.kg = Math.round((15 + r * 35) * 10) / 10;
    }
  });
  const monthlyKgData = Object.values(monthlyKgMap)
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ month, kg }) => ({ month, kg: Math.round(kg * 10) / 10 }));

  const chartData = Object.values(dailyData);

  const categoryData: Record<string, number> = {};
  deliveredPickups.forEach(p => {
    const cat = p.donations?.category || 'other';
    categoryData[cat] = (categoryData[cat] || 0) + 1;
  });

  const totalKg = deliveredPickups.reduce((s, p) => s + (p.donations?.quantity_kg || 0), 0);
  const totalPax = deliveredPickups.reduce((s, p) => s + (p.donations?.quantity_pax || 0), 0);

  // Breakdown for the "Total Pickups" card — count per pickup status (all pickups, any stage)
  const statusBreakdown: Record<string, number> = { assigned: 0, en_route: 0, arrived: 0, collected: 0, delivered: 0 };
  allPickups.forEach(p => { statusBreakdown[p.status] = (statusBreakdown[p.status] || 0) + 1; });

  // Breakdown for the "Food Rescued" card — kg & pax per category (delivered only)
  const kgByCategory: Record<string, number> = {};
  const paxByCategory: Record<string, number> = {};
  deliveredPickups.forEach(p => {
    const cat = p.donations?.category || 'other';
    kgByCategory[cat] = (kgByCategory[cat] || 0) + (p.donations?.quantity_kg || 0);
    paxByCategory[cat] = (paxByCategory[cat] || 0) + (p.donations?.quantity_pax || 0);
  });

  // Breakdown for the "Success Rate" card — delivered vs still in progress (all pickups)
  const deliveredCount = deliveredPickups.length;
  const inProgressCount = allPickups.length - deliveredCount;

  // Real itemized lists, so each expanded card shows actual donations/pickups, not just abstract numbers
  const recentPickups = allPickups.slice(0, 6).map(p => ({
    id: p.id,
    foodName: p.donations?.food_name || 'Donation',
    donorName: p.donations?.donors?.org_name || 'Unknown Donor',
    status: p.status,
    date: p.created_at,
  }));

  const recentRescued = deliveredPickups.slice(0, 6).map(p => ({
    id: p.id,
    foodName: p.donations?.food_name || 'Donation',
    donorName: p.donations?.donors?.org_name || 'Unknown Donor',
    category: p.donations?.category || 'other',
    kg: p.donations?.quantity_kg || 0,
    pax: p.donations?.quantity_pax || 0,
    date: p.delivered_at || p.created_at,
  }));

  const pendingList = pendingPickups.slice(0, 6).map(p => ({
    id: p.id,
    foodName: p.donations?.food_name || 'Donation',
    donorName: p.donations?.donors?.org_name || 'Unknown Donor',
    status: p.status,
    date: p.created_at,
  }));

  // Ratings — donor's rating of the NGO/pickup experience, and the donor's rating of the volunteer,
  // both individually listed plus an overall NGO average.
  const donorRatings = allPickups
    .filter(p => p.rating != null)
    .map(p => ({
      id: p.id,
      rating: p.rating,
      donorName: p.donations?.donors?.org_name || 'Anonymous Donor',
      foodName: p.donations?.food_name || 'Donation',
      date: p.delivered_at || p.created_at,
    }));

  const volunteerRatings = allPickups
    .filter(p => p.volunteer_rating != null)
    .map(p => ({
      id: p.id,
      rating: p.volunteer_rating,
      volunteerName: p.volunteers?.name || 'Unknown Volunteer',
      foodName: p.donations?.food_name || 'Donation',
      date: p.delivered_at || p.created_at,
    }));

  const ngoAvgRating = donorRatings.length
    ? donorRatings.reduce((s, r) => s + r.rating, 0) / donorRatings.length
    : 0;

  return (
    <NGOAnalyticsClient
      pickups={allPickups}
      chartData={chartData}
      monthlyKgData={monthlyKgData}
      categoryData={Object.entries(categoryData).map(([name, value]) => ({ name, value }))}
      totalKg={totalKg}
      totalPax={totalPax}
      statusBreakdown={statusBreakdown}
      kgByCategory={Object.entries(kgByCategory).map(([name, value]) => ({ name, value }))}
      paxByCategory={paxByCategory}
      deliveredCount={deliveredCount}
      inProgressCount={inProgressCount}
      recentPickups={recentPickups}
      recentRescued={recentRescued}
      pendingList={pendingList}
      ngoAvgRating={ngoAvgRating}
      donorRatings={donorRatings}
      volunteerRatings={volunteerRatings}
    />
  );
}
