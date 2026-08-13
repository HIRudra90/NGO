// @ts-nocheck
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Map, Building2 } from 'lucide-react';
import NGODashboardClient from '@/components/ngo/NGODashboardClient';
import NGODashboardStats from '@/components/ngo/NGODashboardStats';
import GlowButton from '@/components/ngo/GlowButton';
import { GLOW_COLORS } from '@/components/ngo/glowTheme';

export default async function NGODashboard() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: ngo } = await supabase
    .from('ngos').select('*').eq('user_id', user?.id ?? '').order('created_at', { ascending: true }).limit(1).maybeSingle();

  if (!ngo) {
    return (
      <div className="p-6 max-w-xl mx-auto mt-20 text-center text-white">
        <Building2 className="w-16 h-16 mx-auto mb-4 text-gray-500" />
        <h2 className="text-xl font-bold mb-2">NGO Profile Not Found</h2>
        <p className="text-gray-400 mb-4">Your NGO profile hasn&apos;t been set up yet. Please complete your profile to access the dashboard.</p>
        <a href="/ngo/profile" className="btn-primary inline-flex">Complete Profile →</a>
      </div>
    );
  }

  // Nearby donations (available)
  const { data: nearbyDonations } = await supabase
    .from('donations')
    .select('*, donors(org_name, org_type, address)')
    .eq('status', 'available')
    .order('created_at', { ascending: false })
    .limit(30);

  // Active pickups for this NGO
  const { data: activePickups } = await supabase
    .from('pickups')
    .select(`
      id, status, volunteer_id, donation_id, created_at, pickup_at, notes,
      donations(food_name, quantity_kg, quantity_pax, category, photo_urls, description, pickup_address, expires_at, is_urgent, created_at, donors(org_name, org_type, address)),
      volunteers(name, phone, avatar_url, vehicle, plate_no)
    `)
    .eq('ngo_id', ngo?.id || '')
    .in('status', ['assigned', 'en_route', 'arrived', 'collected'])
    .order('created_at', { ascending: false });

  // Completed pickups count
  const { count: completedCount } = await supabase
    .from('pickups')
    .select('*', { count: 'exact', head: true })
    .eq('ngo_id', ngo?.id || '')
    .eq('status', 'delivered');

  // Recently completed pickups
  const { data: recentCompleted } = await supabase
    .from('pickups')
    .select(`
      id, status, created_at, pickup_at, delivered_at, notes, rating, volunteer_rating, food_rating, donor_rating,
      donations(food_name, quantity_kg, quantity_pax, category, photo_urls, description, pickup_address, expires_at, created_at, donors(org_name, org_type, address)),
      volunteers(name, phone, avatar_url, vehicle, plate_no)
    `)
    .eq('ngo_id', ngo?.id || '')
    .eq('status', 'delivered')
    .order('delivered_at', { ascending: false })
    .limit(8);

  // Volunteers
  const { data: volunteers } = await supabase
    .from('volunteers')
    .select('*')
    .eq('ngo_id', ngo?.id || '');

  // --- NGO Ranking computation ---
  const { data: allNgosRaw } = await supabase
    .from('ngos')
    .select('id, org_name');

  const { data: allDeliveredPickupsRaw } = await supabase
    .from('pickups')
    .select('id, ngo_id, volunteer_rating, rating, status')
    .eq('status', 'delivered');

  const ngoStatsMap: Record<string, { id: string; name: string; completedCount: number; ratings: number[] }> = {};

  allNgosRaw?.forEach(n => {
    ngoStatsMap[n.id] = {
      id: n.id,
      name: n.org_name || 'Anonymous NGO',
      completedCount: 0,
      ratings: [],
    };
  });

  allDeliveredPickupsRaw?.forEach(p => {
    if (ngoStatsMap[p.ngo_id]) {
      ngoStatsMap[p.ngo_id].completedCount += 1;
      const r = p.volunteer_rating ?? p.rating;
      if (r) ngoStatsMap[p.ngo_id].ratings.push(r);
    }
  });

  const rankedNgos = Object.values(ngoStatsMap)
    .map(n => {
      const avg = n.ratings.length > 0
        ? n.ratings.reduce((a, b) => a + b, 0) / n.ratings.length
        : 5.0;
      return {
        id: n.id,
        name: n.name,
        metric: n.completedCount,
        metricLabel: 'pickups done',
        avgRating: Math.min(5, Math.max(1, avg)),
      };
    })
    .sort((a, b) => b.metric - a.metric || b.avgRating - a.avgRating);

  const myIndex = rankedNgos.findIndex(n => n.id === ngo.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : rankedNgos.length + 1;
  const myAvgRating = myIndex >= 0 ? rankedNgos[myIndex].avgRating : 5.0;

  const rankData = {
    myRank,
    myAvgRating,
    allNgos: rankedNgos,
    myId: ngo.id,
  };

  const completedWithRatings = recentCompleted?.map(p => ({
    id: p.id,
    food_name: p.donations?.food_name || 'Donation',
    category: p.donations?.category || 'other',
    quantity_kg: p.donations?.quantity_kg || 0,
    delivered_at: p.delivered_at,
    volunteer_name: p.volunteers?.name || 'Unassigned',
    volunteer_rating: p.volunteer_rating ?? p.rating ?? null,
  })) || [];

  const stats = {
    nearbyAvailable: nearbyDonations?.length || 0,
    activePickups: activePickups?.length || 0,
    completed: completedCount || 0,
    volunteers: volunteers?.length || 0,
    availableVolunteers: volunteers?.filter(v => v.is_available).length || 0,
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">NGO Dashboard</h1>
          {!ngo?.is_verified && (
            <span
              className="inline-flex items-center gap-1 mt-1 text-xs px-2.5 py-1 rounded-full font-medium"
              style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b', boxShadow: '0 0 0 1px rgba(245,158,11,0.3)' }}
            >
              Pending verification by admin
            </span>
          )}
        </div>
        <Link href="/ngo/map">
          <GlowButton color={GLOW_COLORS.blue} type="button">
            <Map className="w-4 h-4" />
            Open Live Map
          </GlowButton>
        </Link>
      </div>

      <NGODashboardStats
        stats={stats}
        nearbyDonations={nearbyDonations || []}
        activePickups={activePickups || []}
        recentCompleted={recentCompleted || []}
        volunteers={volunteers || []}
        rankData={rankData}
        completedWithRatings={completedWithRatings}
      />

      <NGODashboardClient
        nearbyDonations={nearbyDonations || []}
        activePickups={activePickups || []}
        ngoId={ngo?.id || ''}
        ngoName={ngo?.org_name || 'An NGO'}
      />
    </div>
  );
}
