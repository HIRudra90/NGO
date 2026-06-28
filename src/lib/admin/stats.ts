import { createServiceClient } from '@/lib/supabase/server';

type ServiceClient = ReturnType<typeof createServiceClient>;

/** Real per-day donation/pickup counts for the trailing 30 days (zero-filled, no gaps). */
export async function getDailyActivity(supabase: ServiceClient) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const [{ data: donationsLast30 }, { data: pickupsLast30 }] = await Promise.all([
    supabase.from('donations').select('created_at').gte('created_at', thirtyDaysAgo.toISOString()),
    supabase.from('pickups').select('created_at').gte('created_at', thirtyDaysAgo.toISOString()),
  ]);

  const dayKey = (d: string | Date) => new Date(d).toISOString().slice(0, 10);
  const donationsByDay = new Map<string, number>();
  (donationsLast30 || []).forEach((d: any) => {
    const k = dayKey(d.created_at);
    donationsByDay.set(k, (donationsByDay.get(k) || 0) + 1);
  });
  const pickupsByDay = new Map<string, number>();
  (pickupsLast30 || []).forEach((p: any) => {
    const k = dayKey(p.created_at);
    pickupsByDay.set(k, (pickupsByDay.get(k) || 0) + 1);
  });

  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(thirtyDaysAgo);
    date.setDate(date.getDate() + i);
    const key = dayKey(date);
    return {
      date: date.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      donations: donationsByDay.get(key) || 0,
      pickups: pickupsByDay.get(key) || 0,
    };
  });
}

/** Real kg collected (completed donations) per calendar month, trailing 6 months. */
export async function getMonthlyKg(supabase: ServiceClient) {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const { data: completedLast6Months } = await supabase
    .from('donations').select('quantity_kg, created_at').eq('status', 'completed').gte('created_at', sixMonthsAgo.toISOString());

  const monthKey = (d: string | Date) => {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${dt.getMonth()}`;
  };
  const kgByMonth = new Map<string, number>();
  (completedLast6Months || []).forEach((d: any) => {
    const k = monthKey(d.created_at);
    kgByMonth.set(k, (kgByMonth.get(k) || 0) + (d.quantity_kg || 0));
  });

  return Array.from({ length: 6 }, (_, i) => {
    const date = new Date(sixMonthsAgo);
    date.setMonth(date.getMonth() + i);
    const key = monthKey(date);
    return {
      month: date.toLocaleDateString('en', { month: 'short', year: 'numeric' }),
      kg: Math.round((kgByMonth.get(key) || 0) * 10) / 10,
    };
  });
}
