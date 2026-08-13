// @ts-nocheck
'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import RankChart, { RankEntry } from '@/components/shared/RankChart';
import { Trophy, Award, Heart, ShieldCheck } from 'lucide-react';

const MOCK_DONORS: RankEntry[] = [
  { id: '1', name: 'Grand Palace Hotel', metric: 4200, metricLabel: 'people fed', avgRating: 4.9 },
  { id: '2', name: 'Sunway Bakery', metric: 3100, metricLabel: 'people fed', avgRating: 4.8 },
  { id: '3', name: 'Fresh Mart Supermarket', metric: 2500, metricLabel: 'people fed', avgRating: 4.7 },
  { id: '4', name: 'Green Leaf Cafe', metric: 1800, metricLabel: 'people fed', avgRating: 4.9 },
  { id: '5', name: 'Al-Madina Restaurant', metric: 1200, metricLabel: 'people fed', avgRating: 4.6 },
];

const MOCK_NGOS: RankEntry[] = [
  { id: '1', name: 'Hope Food Bank', metric: 380, metricLabel: 'pickups done', avgRating: 5.0 },
  { id: '2', name: 'Kechara Soup Kitchen', metric: 290, metricLabel: 'pickups done', avgRating: 4.9 },
  { id: '3', name: 'Community Care Foundation', metric: 210, metricLabel: 'pickups done', avgRating: 4.8 },
  { id: '4', name: 'Mercy Food Relief', metric: 160, metricLabel: 'pickups done', avgRating: 4.7 },
  { id: '5', name: 'Helping Hands Shelter', metric: 110, metricLabel: 'pickups done', avgRating: 4.9 },
];

export default function HomeLeaderboards() {
  const [donors, setDonors] = useState<RankEntry[]>(MOCK_DONORS);
  const [ngos, setNgos] = useState<RankEntry[]>(MOCK_NGOS);

  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createClient();
        
        // Load donors
        const { data: donorsData } = await supabase.from('donors').select('id, org_name, rating');
        const { data: donationsData } = await supabase.from('donations').select('donor_id, quantity_kg, quantity_pax, status');
        
        if (donorsData && donorsData.length > 0) {
          const donorMap: Record<string, { id: string; name: string; fed: number; rating: number }> = {};
          donorsData.forEach(d => {
            donorMap[d.id] = { id: d.id, name: d.org_name || 'Donor', fed: 0, rating: d.rating || 5.0 };
          });
          donationsData?.forEach(dn => {
            if (donorMap[dn.donor_id] && (dn.status === 'completed' || dn.status === 'in_transit' || dn.status === 'accepted')) {
              donorMap[dn.donor_id].fed += (dn.quantity_pax || Math.round((dn.quantity_kg || 0) * 2.5));
            }
          });
          const sortedDonors = Object.values(donorMap)
            .map(d => ({ id: d.id, name: d.name, metric: d.fed, metricLabel: 'people fed', avgRating: d.rating }))
            .sort((a, b) => b.metric - a.metric);
          if (sortedDonors.length > 0) setDonors(sortedDonors.slice(0, 5));
        }

        // Load NGOs
        const { data: ngosData } = await supabase.from('ngos').select('id, org_name');
        const { data: pickupsData } = await supabase.from('pickups').select('ngo_id, volunteer_rating, rating, status').eq('status', 'delivered');

        if (ngosData && ngosData.length > 0) {
          const ngoMap: Record<string, { id: string; name: string; count: number; ratings: number[] }> = {};
          ngosData.forEach(n => {
            ngoMap[n.id] = { id: n.id, name: n.org_name || 'NGO', count: 0, ratings: [] };
          });
          pickupsData?.forEach(p => {
            if (ngoMap[p.ngo_id]) {
              ngoMap[p.ngo_id].count += 1;
              const r = p.volunteer_rating ?? p.rating;
              if (r) ngoMap[p.ngo_id].ratings.push(r);
            }
          });
          const sortedNgos = Object.values(ngoMap)
            .map(n => {
              const avg = n.ratings.length > 0 ? n.ratings.reduce((a, b) => a + b, 0) / n.ratings.length : 5.0;
              return { id: n.id, name: n.name, metric: n.count, metricLabel: 'pickups done', avgRating: avg };
            })
            .sort((a, b) => b.metric - a.metric);
          if (sortedNgos.length > 0) setNgos(sortedNgos.slice(0, 5));
        }
      } catch (err) {
        // Fallback to mock data on error
      }
    }
    loadData();
  }, []);

  return (
    <section className="py-20 px-6 bg-slate-50 border-y border-gold-100">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 bg-amber-100/80 px-3 py-1 rounded-full mb-3">
            <Trophy className="w-3.5 h-3.5" /> Impact Leaderboard
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900">Recognizing Our Top Champions</h2>
          <p className="text-gray-500 mt-2 text-base max-w-xl mx-auto">
            Honoring the donors feeding communities and NGOs completing pickups every day.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Top Donors */}
          <div className="bg-white rounded-2xl p-6 border border-gold-200/60 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-gray-900">Top Donors</h3>
                <p className="text-xs text-gray-500">Ranked by total people fed</p>
              </div>
            </div>
            <RankChart entries={donors} type="donor" theme="light" maxRows={5} />
          </div>

          {/* Top NGOs */}
          <div className="bg-white rounded-2xl p-6 border border-gold-200/60 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-gray-900">Top NGOs</h3>
                <p className="text-xs text-gray-500">Ranked by completed food pickups</p>
              </div>
            </div>
            <RankChart entries={ngos} type="ngo" theme="light" maxRows={5} />
          </div>
        </div>
      </div>
    </section>
  );
}
