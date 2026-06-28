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
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('donations').select('*', { count: 'exact', head: true }),
    supabase.from('ngos').select('*', { count: 'exact', head: true }),
    supabase.from('flags').select('*', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('ngos').select('*', { count: 'exact', head: true }).eq('is_verified', false),
    supabase.from('donations').select('*, donors(org_name)').order('created_at', { ascending: false }).limit(10),
    supabase.from('flags').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(5),
  ]);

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

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <GlowStatCard title="Total Users" value={totalUsers || 0} icon="users" color={GLOW_COLORS.blue} href="/admin/users" />
        <GlowStatCard title="All Donations" value={totalDonations || 0} icon="package" color={GLOW_COLORS.green} href="/admin/donations" />
        <GlowStatCard title="NGOs" value={totalNGOs || 0} icon="shield" color={GLOW_COLORS.purple} href="/admin/ngos" />
        <GlowStatCard title="Open Flags" value={openFlags || 0} icon="flag" color={GLOW_COLORS.red} href="/admin/flags" />
      </div>

      <AdminDashboardClient
        recentDonations={recentDonations || []}
        recentFlags={recentFlags || []}
      />
    </div>
  );
}
