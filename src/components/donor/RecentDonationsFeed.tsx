// @ts-nocheck
'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { UrgentBadge } from '@/components/shared/StatusBadge';
import FoodIcon from '@/components/shared/FoodIcon';
import { formatDistanceToNow } from 'date-fns';
import { Package, RefreshCw } from 'lucide-react';
import GlowCard from './GlowCard';
import GlowBadge from './GlowBadge';
import { STATUS_HEX } from './glowTheme';

interface Props {
  donorId: string;
  initialDonations: any[];
}

export default function RecentDonationsFeed({ donorId, initialDonations }: Props) {
  const [donations, setDonations] = useState(initialDonations);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDonations = useCallback(async () => {
    if (!donorId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('donations')
      .select('*')
      .eq('donor_id', donorId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setDonations(data);
  }, [donorId]);

  // Real-time: update the feed the moment a donation is posted, accepted, or completed
  useEffect(() => {
    if (!donorId) return;
    const supabase = createClient();
    const channel = supabase
      .channel('recent-donations-' + donorId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'donations', filter: `donor_id=eq.${donorId}` },
        () => fetchDonations()
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [donorId, fetchDonations]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetchDonations();
    setRefreshing(false);
  }

  return (
    <GlowCard className="p-0">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <h2 className="font-semibold text-sm">Recent Donations</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="text-gray-400 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <Link href="/donor/donations" className="text-xs text-green-400 font-semibold hover:underline">
            View all
          </Link>
        </div>
      </div>

      <div className="divide-y divide-white/5 max-h-[420px] overflow-y-auto">
        {donations.map(d => (
          <Link key={d.id} href={`/donor/donations/${d.id}`} className="flex items-start gap-3 px-5 py-3.5 hover:bg-white/5 transition-colors">
            <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={36} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold truncate">{d.food_name}</span>
                {d.is_urgent && <UrgentBadge />}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <GlowBadge color={STATUS_HEX[d.status] ?? '#9ca3af'}>{d.status.replace('_', ' ')}</GlowBadge>
                <span className="text-xs text-gray-400">{d.quantity_kg} kg</span>
                <span className="text-xs text-gray-600">·</span>
                <span className="text-xs text-gray-400">
                  {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          </Link>
        ))}
        {donations.length === 0 && (
          <div className="py-12 text-center text-gray-500 text-sm">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
            No donations yet
          </div>
        )}
      </div>
    </GlowCard>
  );
}
