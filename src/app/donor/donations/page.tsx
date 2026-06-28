// @ts-nocheck
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PlusCircle, Package } from 'lucide-react';
import { UrgentBadge } from '@/components/shared/StatusBadge';
import FoodIcon from '@/components/shared/FoodIcon';
import { formatDistanceToNow, format } from 'date-fns';
import GlowCard from '@/components/donor/GlowCard';
import GlowButton from '@/components/donor/GlowButton';
import GlowBadge from '@/components/donor/GlowBadge';
import { GLOW_COLORS, STATUS_HEX } from '@/components/donor/glowTheme';

const STATUS_LABELS: Record<string, string> = {
  available: 'Available',
  accepted: 'Accepted',
  in_transit: 'In Transit',
  completed: 'Completed',
  delivered: 'Delivered',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'completed', label: 'Completed' },
  { key: 'expired', label: 'Expired' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default async function DonationsPage({ searchParams }: { searchParams: { status?: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: donor } = await supabase
    .from('donors').select('id').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();

  const { data: allDonations } = await supabase
    .from('donations')
    .select('*')
    .eq('donor_id', donor?.id || '')
    .order('created_at', { ascending: false });

  const activeFilter = searchParams?.status && FILTERS.some(f => f.key === searchParams.status)
    ? searchParams.status
    : 'all';

  const donations = activeFilter === 'all'
    ? allDonations
    : allDonations?.filter(d => d.status === activeFilter);

  const counts: Record<string, number> = { all: allDonations?.length || 0 };
  for (const f of FILTERS) {
    if (f.key === 'all') continue;
    counts[f.key] = allDonations?.filter(d => d.status === f.key).length || 0;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">My Donations</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {donations?.length || 0} {activeFilter !== 'all' ? FILTERS.find(f => f.key === activeFilter)?.label.toLowerCase() : ''} donation{donations?.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link href="/donor/donations/new">
          <GlowButton color={GLOW_COLORS.indigo} type="button">
            <PlusCircle className="w-4 h-4" />
            New Donation
          </GlowButton>
        </Link>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap mb-5">
        {FILTERS.map(f => (
          <Link
            key={f.key}
            href={f.key === 'all' ? '/donor/donations' : `/donor/donations?status=${f.key}`}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
              activeFilter === f.key
                ? 'text-white'
                : 'bg-white/5 text-gray-400 hover:bg-white/10'
            }`}
            style={activeFilter === f.key ? {
              background: `linear-gradient(135deg, ${GLOW_COLORS.indigo}, ${GLOW_COLORS.indigo}cc)`,
              boxShadow: `0 0 18px ${GLOW_COLORS.indigo}66, 0 0 0 1px ${GLOW_COLORS.indigo}55`,
            } : undefined}
          >
            {f.label}
            <span className={`ml-1.5 text-xs ${activeFilter === f.key ? 'text-white/70' : 'text-gray-500'}`}>
              {counts[f.key] ?? 0}
            </span>
          </Link>
        ))}
      </div>

      <GlowCard className="p-0 overflow-hidden">
        <div className="hidden md:grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-5 py-3 border-b border-white/10 bg-white/5 text-xs font-semibold text-gray-400 uppercase tracking-wide">
          <div>Type</div>
          <div>Food</div>
          <div>Qty</div>
          <div>Status</div>
          <div>Expires</div>
        </div>
        <div className="divide-y divide-white/10">
          {donations?.map(d => (
            <Link key={d.id} href={`/donor/donations/${d.id}`} className="block hover:bg-white/5 transition-colors">
              {/* Mobile: stacked card — name/badge on top, qty/expiry as a smaller secondary line */}
              <div className="md:hidden flex items-start gap-3 px-5 py-4">
                <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-white truncate">{d.food_name}</span>
                    <GlowBadge color={STATUS_HEX[d.status] ?? '#9ca3af'}>{STATUS_LABELS[d.status] ?? d.status}</GlowBadge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400 mt-1 flex-wrap">
                    <span className="text-gray-300 font-medium">{d.quantity_kg} kg</span>
                    <span>·</span>
                    <span className={d.is_urgent ? 'text-red-400 font-semibold' : ''}>
                      {formatDistanceToNow(new Date(d.expires_at), { addSuffix: true })}
                    </span>
                    {d.is_urgent && <UrgentBadge />}
                  </div>
                </div>
              </div>

              {/* Desktop: original 5-column grid row */}
              <div className="hidden md:grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-5 py-4 items-center">
                <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={44} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white">{d.food_name}</span>
                    {d.is_urgent && <UrgentBadge />}
                  </div>
                  <span className="text-xs text-gray-400 capitalize">{d.category}</span>
                  {d.pickup_address && <div className="text-xs text-gray-400 truncate max-w-xs">{d.pickup_address}</div>}
                </div>
                <div className="text-sm font-semibold text-gray-300">{d.quantity_kg} kg</div>
                <GlowBadge color={STATUS_HEX[d.status] ?? '#9ca3af'}>{STATUS_LABELS[d.status] ?? d.status}</GlowBadge>
                <div className="text-xs text-gray-400 text-right">
                  <div className={d.is_urgent ? 'text-red-400 font-semibold' : ''}>
                    {formatDistanceToNow(new Date(d.expires_at), { addSuffix: true })}
                  </div>
                  <div className="text-gray-500">{format(new Date(d.created_at), 'MMM d')}</div>
                </div>
              </div>
            </Link>
          ))}
          {(!donations || donations.length === 0) && (
            <div className="py-16 text-center">
              <Package className="w-10 h-10 mx-auto mb-3 text-gray-600" />
              <p className="text-gray-400 text-sm">
                {activeFilter === 'all' ? 'No donations yet' : `No ${FILTERS.find(f => f.key === activeFilter)?.label.toLowerCase()} donations`}
              </p>
              <Link href="/donor/donations/new" className="mt-4 inline-flex">
                <GlowButton color={GLOW_COLORS.indigo} type="button">Post Your First Donation</GlowButton>
              </Link>
            </div>
          )}
        </div>
      </GlowCard>
    </div>
  );
}
