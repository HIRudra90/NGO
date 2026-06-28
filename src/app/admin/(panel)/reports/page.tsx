import { redirect } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { getDailyActivity, getMonthlyKg } from '@/lib/admin/stats';
import AdminReportsClient from '@/components/admin/AdminReportsClient';

export default async function AdminReportsPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');

  const supabase = createServiceClient();

  const [
    { count: totalDonors },
    { count: totalNGOs },
    { count: totalDonations },
    { count: completedPickups },
    { data: topDonors },
    { data: allDonors },
    { data: verifiedNgos },
    { data: recentDonations },
    { data: deliveredPickups },
    dailyActivity,
    monthlyKg,
  ] = await Promise.all([
    supabase.from('donors').select('*', { count: 'exact', head: true }),
    supabase.from('ngos').select('*', { count: 'exact', head: true }).eq('is_verified', true),
    supabase.from('donations').select('*', { count: 'exact', head: true }),
    supabase.from('pickups').select('*', { count: 'exact', head: true }).eq('status', 'delivered'),
    supabase.from('donors').select('org_name, total_donated, rating').order('total_donated', { ascending: false }).limit(5),
    supabase.from('donors').select('org_name, org_type, total_donated, rating, created_at, profiles(full_name, phone, is_active)').order('total_donated', { ascending: false }).limit(50),
    supabase.from('ngos').select('org_name, contact_person, address, coverage_radius, capacity_kg, created_at').eq('is_verified', true).order('created_at', { ascending: false }).limit(50),
    supabase.from('donations').select('id, food_name, quantity_kg, status, created_at, donors(org_name)').order('created_at', { ascending: false }).limit(50),
    supabase.from('pickups').select('donation_id, delivered_at, rating, donations(food_name, quantity_kg, donors(org_name)), ngos(org_name), volunteers(name)').eq('status', 'delivered').order('delivered_at', { ascending: false }).limit(50),
    getDailyActivity(supabase),
    getMonthlyKg(supabase),
  ]);

  return (
    <AdminReportsClient
      summary={{ totalDonors: totalDonors || 0, totalNGOs: totalNGOs || 0, totalDonations: totalDonations || 0, completedPickups: completedPickups || 0 }}
      topDonors={topDonors || []}
      allDonors={allDonors || []}
      verifiedNgos={verifiedNgos || []}
      recentDonations={recentDonations || []}
      deliveredPickups={deliveredPickups || []}
      dailyActivity={dailyActivity}
      monthlyKg={monthlyKg}
    />
  );
}
