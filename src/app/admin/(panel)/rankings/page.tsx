// @ts-nocheck
import { redirect } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { Trophy, Heart, ShieldCheck } from 'lucide-react';
import RankChart, { RankEntry } from '@/components/shared/RankChart';

export default async function AdminRankingsPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');

  const supabase = createServiceClient();

  // Load Donors and compute rankings
  const { data: donorsData } = await supabase.from('donors').select('id, org_name, rating');
  const { data: donationsData } = await supabase.from('donations').select('donor_id, quantity_kg, quantity_pax, status');
  const { data: pickupsData } = await supabase.from('pickups').select('donation_id, donor_rating, rating, volunteer_rating, ngo_id, status');

  const donorRatingMap: Record<string, number> = {};
  pickupsData?.forEach(p => {
    const r = p.donor_rating ?? p.rating;
    if (r) donorRatingMap[p.donation_id] = r;
  });

  const donorMap: Record<string, { id: string; name: string; fed: number; ratings: number[] }> = {};
  donorsData?.forEach(d => {
    donorMap[d.id] = { id: d.id, name: d.org_name || 'Donor', fed: 0, ratings: d.rating ? [d.rating] : [] };
  });

  donationsData?.forEach(dn => {
    if (donorMap[dn.donor_id] && (dn.status === 'completed' || dn.status === 'in_transit' || dn.status === 'accepted')) {
      donorMap[dn.donor_id].fed += (dn.quantity_pax || Math.round((dn.quantity_kg || 0) * 2.5));
    }
  });

  const donorEntries: RankEntry[] = Object.values(donorMap)
    .map(d => {
      const avg = d.ratings.length > 0 ? d.ratings.reduce((a, b) => a + b, 0) / d.ratings.length : 5.0;
      return { id: d.id, name: d.name, metric: d.fed, metricLabel: 'people fed', avgRating: Math.min(5, Math.max(1, avg)) };
    })
    .sort((a, b) => b.metric - a.metric);

  // Load NGOs and compute rankings
  const { data: ngosData } = await supabase.from('ngos').select('id, org_name');
  const ngoMap: Record<string, { id: string; name: string; count: number; ratings: number[] }> = {};
  ngosData?.forEach(n => {
    ngoMap[n.id] = { id: n.id, name: n.org_name || 'NGO', count: 0, ratings: [] };
  });

  pickupsData?.filter(p => p.status === 'delivered').forEach(p => {
    if (ngoMap[p.ngo_id]) {
      ngoMap[p.ngo_id].count += 1;
      const r = p.volunteer_rating ?? p.rating;
      if (r) ngoMap[p.ngo_id].ratings.push(r);
    }
  });

  const ngoEntries: RankEntry[] = Object.values(ngoMap)
    .map(n => {
      const avg = n.ratings.length > 0 ? n.ratings.reduce((a, b) => a + b, 0) / n.ratings.length : 5.0;
      return { id: n.id, name: n.name, metric: n.count, metricLabel: 'pickups done', avgRating: Math.min(5, Math.max(1, avg)) };
    })
    .sort((a, b) => b.metric - a.metric);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" />
            Platform Leaderboards & Rankings
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time standings for Donors and NGOs based on community impact
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Donor Leaderboard */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Donor Leaderboard</h2>
              <p className="text-xs text-gray-500">Ranked by total people fed</p>
            </div>
          </div>
          <RankChart entries={donorEntries} type="donor" theme="light" />
        </div>

        {/* NGO Leaderboard */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">NGO Leaderboard</h2>
              <p className="text-xs text-gray-500">Ranked by completed food pickups</p>
            </div>
          </div>
          <RankChart entries={ngoEntries} type="ngo" theme="light" />
        </div>
      </div>
    </div>
  );
}
