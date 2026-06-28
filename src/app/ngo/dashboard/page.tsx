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

  // Active pickups for this NGO (include donation_id explicitly for status updates)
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

  // Recently completed pickups (itemized, for the "Completed" stat popup)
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
