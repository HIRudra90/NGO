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

  const { data: donor } = await supabase
    .from('donors').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();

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
      <DonorDashboardStats donations={donations || []} />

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
