// @ts-nocheck
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PlusCircle, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import DonorMapSection from '@/components/donor/DonorMapSection';
import RecentDonationsFeed from '@/components/donor/RecentDonationsFeed';
import DonorDashboardStats from '@/components/donor/DonorDashboardStats';
import GlowCard from '@/components/donor/GlowCard';
import GlowButton from '@/components/donor/GlowButton';
import { GLOW_COLORS } from '@/components/donor/glowTheme';

export default async function DonorDashboard() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { getOrCreateDonor } = await import('@/lib/donor');
  const donor = await getOrCreateDonor(supabase, user);

  const { data: donations } = await supabase
    .from('donations')
    .select('*')
    .eq('donor_id', donor?.id || '')
    .order('created_at', { ascending: false })
    .limit(20);

  // Fetch NGOs that have set their location so donor can see them on the map
  const { data: nearbyNgos } = await supabase
    .from('ngos')
    .select('id, org_name, address, lat, lng, coverage_radius, capacity_kg, is_verified')
    .not('lat', 'is', null)
    .not('lng', 'is', null);

  // --- Compute Donor Rankings ---
  const { data: allDonorsRaw } = await supabase
    .from('donors')
    .select('id, org_name, rating');

  const { data: allDonationsRaw } = await supabase
    .from('donations')
    .select('id, donor_id, quantity_kg, quantity_pax, status');

  const { data: allPickupsRaw } = await supabase
    .from('pickups')
    .select('id, donation_id, donor_rating, rating, status');

  // Map donation rating by donation_id
  const donorRatingByDonation: Record<string, number> = {};
  allPickupsRaw?.forEach(p => {
    const r = p.donor_rating ?? p.rating;
    if (r) donorRatingByDonation[p.donation_id] = r;
  });

  const donorStatsMap: Record<string, { id: string; name: string; peopleFed: number; ratings: number[] }> = {};

  allDonorsRaw?.forEach(d => {
    donorStatsMap[d.id] = {
      id: d.id,
      name: d.org_name || 'Anonymous Donor',
      peopleFed: 0,
      ratings: d.rating ? [d.rating] : [],
    };
  });

  allDonationsRaw?.forEach(d => {
    if (!donorStatsMap[d.donor_id]) return;
    if (d.status === 'completed' || d.status === 'in_transit' || d.status === 'accepted') {
      const pax = d.quantity_pax || Math.round((d.quantity_kg || 0) * 2.5);
      donorStatsMap[d.donor_id].peopleFed += pax;
    }
    if (donorRatingByDonation[d.id]) {
      donorStatsMap[d.donor_id].ratings.push(donorRatingByDonation[d.id]);
    }
  });

  const rankedDonors = Object.values(donorStatsMap)
    .map(d => {
      const avg = d.ratings.length > 0
        ? d.ratings.reduce((a, b) => a + b, 0) / d.ratings.length
        : 5.0;
      return {
        id: d.id,
        name: d.name,
        metric: d.peopleFed,
        metricLabel: 'people fed',
        avgRating: Math.min(5, Math.max(1, avg)),
      };
    })
    .sort((a, b) => b.metric - a.metric || b.avgRating - a.avgRating);

  const myIndex = rankedDonors.findIndex(d => d.id === donor?.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : rankedDonors.length + 1;
  const myAvgRating = myIndex >= 0 ? rankedDonors[myIndex].avgRating : 5.0;

  const rankData = {
    myRank,
    myAvgRating,
    allDonors: rankedDonors,
    myId: donor?.id || '',
  };

  // Completed donations with ratings for current donor
  const completedWithRatings = donations
    ?.filter(d => d.status === 'completed')
    .map(d => ({
      id: d.id,
      food_name: d.food_name,
      category: d.category,
      quantity_kg: d.quantity_kg,
      created_at: d.created_at,
      photo_urls: d.photo_urls,
      donor_rating: donorRatingByDonation[d.id] ?? null,
    })) || [];

  const urgentCount = donations?.filter(d => d.is_urgent && d.status === 'available').length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        </div>
        <Link href="/donor/donations/new">
          <GlowButton color={GLOW_COLORS.indigo} type="button">
            <PlusCircle className="w-4 h-4" />
            Post Donation
          </GlowButton>
        </Link>
      </div>

      {/* Stats */}
      <DonorDashboardStats
        donations={donations || []}
        rankData={rankData}
        completedWithRatings={completedWithRatings}
      />

      {/* Urgent Alert */}
      {urgentCount > 0 && (
        <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mb-6">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-sm text-red-300">
            <strong>{urgentCount} donation{urgentCount > 1 ? 's' : ''}</strong> expiring in under 2 hours — share now!
          </p>
          <Link href="/donor/donations" className="ml-auto text-sm font-semibold text-red-400 hover:underline">View</Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Map */}
        <div className="lg:col-span-3">
          <GlowCard className="p-4">
            <h2 className="font-semibold mb-1 text-sm">Nearby NGOs</h2>
            <p className="text-xs text-gray-400 mb-3">
              🏢 Pins show NGO locations — click one to donate directly to them
            </p>
            <DonorMapSection ngos={nearbyNgos || []} />
          </GlowCard>
        </div>

        {/* Recent Donations Feed — live-updating, scrollable */}
        <div className="lg:col-span-2">
          <RecentDonationsFeed donorId={donor?.id || ''} initialDonations={donations || []} />
        </div>
      </div>
    </div>
  );
}
