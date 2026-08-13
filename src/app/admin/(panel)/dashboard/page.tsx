// @ts-nocheck
import { redirect } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { Flag, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import AdminDashboardClient from '@/components/admin/AdminDashboardClient';
import GlowStatCard from '@/components/admin/GlowStatCard';
import { GLOW_COLORS } from '@/components/admin/glowTheme';
import Link from 'next/link';

export default async function AdminDashboard() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');

  const supabase = createServiceClient();

  const [
    { count: totalUsers },
    { count: totalDonations },
    { count: totalNGOs },
    { count: openFlags },
    { count: pendingNGOs },
    { data: recentDonations },
    { data: recentFlags },
    { data: donorsData },
    { data: donationsData },
    { data: ngosData },
    { data: pickupsData },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('donations').select('*', { count: 'exact', head: true }),
    supabase.from('ngos').select('*', { count: 'exact', head: true }),
    supabase.from('flags').select('*', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('ngos').select('*', { count: 'exact', head: true }).eq('is_verified', false),
    supabase.from('donations').select('*, donors(org_name)').order('created_at', { ascending: false }).limit(10),
    supabase.from('flags').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(5),
    supabase.from('donors').select('id, org_name, rating'),
    supabase.from('donations').select('donor_id, quantity_kg, quantity_pax, status, category, description'),
    supabase.from('ngos').select('id, org_name'),
    supabase.from('pickups').select('donation_id, donor_rating, rating, volunteer_rating, ngo_id, status'),
  ]);

  // Compute donor rank entries
  const donorMap: Record<string, { id: string; name: string; fed: number; ratings: number[] }> = {};
  donorsData?.forEach(d => {
    donorMap[d.id] = { id: d.id, name: d.org_name || 'Donor', fed: 0, ratings: d.rating ? [d.rating] : [] };
  });
  donationsData?.forEach(dn => {
    if (donorMap[dn.donor_id] && (dn.status === 'completed' || dn.status === 'in_transit' || dn.status === 'accepted')) {
      donorMap[dn.donor_id].fed += (dn.quantity_pax || Math.round((dn.quantity_kg || 0) * 2.5));
    }
  });
  const donorEntries = Object.values(donorMap)
    .map(d => {
      const avg = d.ratings.length > 0 ? d.ratings.reduce((a, b) => a + b, 0) / d.ratings.length : 5.0;
      return { id: d.id, name: d.name, metric: d.fed, metricLabel: 'people fed', avgRating: Math.min(5, Math.max(1, avg)) };
    })
    .sort((a, b) => b.metric - a.metric)
    .slice(0, 5);

  // Compute NGO rank entries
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
  const ngoEntries = Object.values(ngoMap)
    .map(n => {
      const avg = n.ratings.length > 0 ? n.ratings.reduce((a, b) => a + b, 0) / n.ratings.length : 5.0;
      return { id: n.id, name: n.name, metric: n.count, metricLabel: 'pickups done', avgRating: Math.min(5, Math.max(1, avg)) };
    })
    .sort((a, b) => b.metric - a.metric)
    .slice(0, 5);

  // Compute Financial Support total
  const financialDonations = donationsData?.filter(d => 
    d.category === 'financial_support' || (d.description && d.description.includes('[Financial Support'))
  ) || [];
  const financialTotal = financialDonations.reduce((acc, curr) => acc + (curr.quantity_kg || curr.quantity_pax || 0), 0);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">{format(new Date(), 'EEEE, d MMMM yyyy')} · Signed in as {admin.username}</p>
      </div>

      {/* Alert for pending NGOs */}
      {(pendingNGOs || 0) > 0 && (
        <Link href="/admin/ngos">
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 hover:bg-amber-100 transition-colors cursor-pointer">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            <p className="text-sm text-amber-800">
              <strong>{pendingNGOs} NGO{(pendingNGOs || 0) > 1 ? 's' : ''}</strong> waiting for verification
            </p>
            <span className="ml-auto text-xs font-semibold text-amber-600">Review →</span>
          </div>
        </Link>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <GlowStatCard title="Financial Fund" value={`$${financialTotal.toFixed(0)}`} icon="star" color={GLOW_COLORS.amber} href="/admin/financial-support" sub="Admin Fund total" />
        <GlowStatCard title="Total Users" value={totalUsers || 0} icon="users" color={GLOW_COLORS.blue} href="/admin/users" />
        <GlowStatCard title="All Donations" value={totalDonations || 0} icon="package" color={GLOW_COLORS.green} href="/admin/donations" />
        <GlowStatCard title="NGOs" value={totalNGOs || 0} icon="shield" color={GLOW_COLORS.purple} href="/admin/ngos" />
        <GlowStatCard title="Open Flags" value={openFlags || 0} icon="flag" color={GLOW_COLORS.red} href="/admin/flags" />
      </div>

      <AdminDashboardClient
        recentDonations={recentDonations || []}
        recentFlags={recentFlags || []}
        donorEntries={donorEntries}
        ngoEntries={ngoEntries}
        financialTotal={financialTotal}
        financialCount={financialDonations.length}
      />
    </div>
  );
}
