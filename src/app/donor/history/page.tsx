// @ts-nocheck
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { History, TrendingUp, Package, Users, Star, Filter } from 'lucide-react';
import FoodIcon from '@/components/shared/FoodIcon';
import Link from 'next/link';
import GlowCard from '@/components/donor/GlowCard';
import GlowBadge from '@/components/donor/GlowBadge';
import GlowStatCard from '@/components/donor/GlowStatCard';
import GlowModal from '@/components/donor/GlowModal';
import { GLOW_COLORS, STATUS_HEX } from '@/components/donor/glowTheme';

function ListRow({ left, title, subtitle, right, onClick }: { left: React.ReactNode; title: string; subtitle: string; right: React.ReactNode; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] transition-colors ${onClick ? 'cursor-pointer' : ''}`}
    >
      {left}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-white text-sm truncate">{title}</p>
        <p className="text-xs text-gray-500 truncate">{subtitle}</p>
      </div>
      {right}
    </div>
  );
}

interface HistoryDonation {
  id: string;
  food_name: string;
  category: string;
  quantity_kg: number;
  quantity_pax: number | null;
  status: string;
  created_at: string;
  expires_at: string;
  photo_urls: string[] | null;
  pickups: {
    status: string;
    delivered_at: string | null;
    rating: number | null;
    ngos: { org_name: string } | null;
  }[];
}

export default function DonorHistoryPage() {
  const supabase = createClient();
  const [donations, setDonations] = useState<HistoryDonation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [expanded, setExpanded] = useState<'all' | 'completed' | 'rescued' | 'rated' | null>(null);

  useEffect(() => { fetchHistory(); }, []);

  async function fetchHistory() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const { data: donor } = await supabase
      .from('donors').select('id').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    if (!donor) { setLoading(false); return; }

    const { data, error } = await supabase
      .from('donations')
      .select(`id, food_name, category, quantity_kg, quantity_pax, status, created_at, expires_at, photo_urls,
        pickups ( status, delivered_at, rating, ngos ( org_name ) )`)
      .eq('donor_id', donor.id)
      .order('created_at', { ascending: false });

    if (error) console.error('Failed to fetch donation history:', error);

    setDonations((data as HistoryDonation[]) || []);
    setLoading(false);
  }

  const completedDonations = donations.filter(d => d.status === 'completed');
  const totalKg = completedDonations.reduce((sum, d) => sum + d.quantity_kg, 0);
  const totalPax = completedDonations.reduce((sum, d) => sum + (d.quantity_pax || 0), 0);
  const ratedDonations = donations.filter(d => d.pickups.some(p => p.rating));
  const allRatings = donations.flatMap(d => d.pickups.map(p => p.rating).filter(Boolean)) as number[];
  const avgRating = allRatings.length ? (allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1) : 'N/A';

  const filtered = filter === 'all'
    ? donations
    : filter === 'rated'
      ? ratedDonations
      : donations.filter(d => d.status === filter);

  const STAT_CARDS = [
    { key: 'all', expand: 'all' as const, label: 'Total Donations', value: donations.length, icon: 'package', color: GLOW_COLORS.blue },
    { key: 'completed', expand: 'completed' as const, label: 'Completed', value: completedDonations.length, icon: 'trending', color: GLOW_COLORS.green },
    { key: 'completed', expand: 'rescued' as const, label: 'Food Rescued', value: `${totalKg.toFixed(0)} kg`, icon: 'package', color: GLOW_COLORS.amber },
    { key: 'rated', expand: 'rated' as const, label: 'Avg Rating', value: avgRating, icon: 'star', color: '#f59e0b' },
  ];

  const MODAL_CONFIG = {
    all: { title: 'All Donations', icon: <Package className="w-5 h-5" style={{ color: GLOW_COLORS.blue }} />, statValue: donations.length, statLabel: 'Total Donations Posted', items: donations },
    completed: { title: 'Completed Donations', icon: <TrendingUp className="w-5 h-5" style={{ color: GLOW_COLORS.green }} />, statValue: completedDonations.length, statLabel: 'Total Donations Completed', items: completedDonations },
    rescued: { title: 'Food Rescued', icon: <Package className="w-5 h-5" style={{ color: GLOW_COLORS.amber }} />, statValue: `${totalKg.toFixed(0)} kg`, statLabel: 'Total Food Rescued', items: completedDonations },
    rated: { title: 'Rated Pickups', icon: <Star className="w-5 h-5" style={{ color: '#f59e0b' }} />, statValue: avgRating, statLabel: 'Average Rating', items: ratedDonations },
  } as const;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <History className="w-6 h-6" style={{ color: GLOW_COLORS.indigo }} /> Donation History
          </h1>
          <p className="text-gray-400 text-sm mt-1">All your past and current donations</p>
        </div>
      </div>

      {/* Summary Stats — clickable, opens a detail popup */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {STAT_CARDS.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <GlowStatCard
              title={stat.label}
              value={stat.value}
              icon={stat.icon}
              color={stat.color}
              onClick={() => setExpanded(stat.expand)}
              active={expanded === stat.expand}
            />
          </motion.div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap items-center">
        {['all', 'available', 'accepted', 'in_transit', 'completed', 'expired', 'cancelled', 'rated'].map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className="px-3 py-1.5 rounded-full text-sm font-medium capitalize transition-all flex items-center gap-1"
            style={filter === s
              ? {
                  background: `${GLOW_COLORS.indigo}33`,
                  color: '#fff',
                  boxShadow: `0 0 0 1px ${GLOW_COLORS.indigo}80, 0 0 16px ${GLOW_COLORS.indigo}55`,
                }
              : { background: 'rgba(255,255,255,0.05)', color: '#9ca3af' }
            }
          >
            {s === 'rated' && <Star className="w-3 h-3" />}
            {s === 'all' ? 'All' : s === 'rated' ? 'Rated' : s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Donations List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <GlowCard key={i} className="animate-pulse">
              <div className="h-4 bg-white/10 rounded w-1/3 mb-3" />
              <div className="h-3 bg-white/5 rounded w-1/2" />
            </GlowCard>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          {filter === 'rated' ? (
            <>
              <Star className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No rated pickups yet</p>
              <p className="text-xs mt-1 text-gray-600">Rate a completed pickup from its donation detail page</p>
            </>
          ) : (
            <>
              <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No donations found</p>
              <Link href="/donor/donations/new"
                className="mt-3 inline-block text-sm hover:underline" style={{ color: GLOW_COLORS.indigo }}>
                Post your first donation →
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((donation, i) => {
            const pickup = donation.pickups?.[0];
            return (
              <motion.div key={donation.id}
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}>
                <Link href={`/donor/donations/${donation.id}`} className="block group">
                  <GlowCard className="hover:-translate-y-0.5 transition-transform">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <FoodIcon category={donation.category} photoUrl={donation.photo_urls?.[0]} size={44} />
                        <div>
                          <p className="font-semibold text-white transition-colors">
                            {donation.food_name}
                          </p>
                          <p className="text-sm text-gray-400 mt-0.5">
                            {donation.quantity_kg} kg
                            {donation.quantity_pax ? ` · ${donation.quantity_pax} pax` : ''}
                            <span className="mx-2">·</span>
                            {format(new Date(donation.created_at), 'dd MMM yyyy')}
                          </p>
                          {pickup?.ngos && (
                            <p className="text-xs text-gray-500 mt-1">
                              Picked up by <span style={{ color: GLOW_COLORS.indigo }}>{pickup.ngos.org_name}</span>
                              {pickup.rating ? (
                                <>
                                  {' · '}
                                  <span className="text-amber-400">{'★'.repeat(pickup.rating)}</span>
                                  <span className="text-gray-600">{'★'.repeat(5 - pickup.rating)}</span>
                                  {` (${pickup.rating}/5)`}
                                </>
                              ) : ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <GlowBadge color={STATUS_HEX[donation.status] ?? '#9ca3af'}>
                        {donation.status.replace('_', ' ')}
                      </GlowBadge>
                    </div>
                  </GlowCard>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}

      <GlowModal
        open={expanded !== null}
        onClose={() => setExpanded(null)}
        title={expanded ? MODAL_CONFIG[expanded].title : ''}
        icon={expanded ? MODAL_CONFIG[expanded].icon : null}
        maxWidth="max-w-2xl"
      >
        {expanded && (
          <>
            <div className="rounded-xl p-4 mb-5" style={{ background: `${STAT_CARDS.find(s => s.expand === expanded)?.color ?? GLOW_COLORS.indigo}1a` }}>
              <p className="text-2xl font-bold" style={{ color: STAT_CARDS.find(s => s.expand === expanded)?.color ?? GLOW_COLORS.indigo }}>
                {MODAL_CONFIG[expanded].statValue}
              </p>
              <p className="text-xs mt-0.5" style={{ color: `${STAT_CARDS.find(s => s.expand === expanded)?.color ?? GLOW_COLORS.indigo}b3` }}>
                {MODAL_CONFIG[expanded].statLabel}
              </p>
            </div>

            {MODAL_CONFIG[expanded].items.length > 0 ? (
              <>
                <p className="text-xs font-semibold text-gray-400 tracking-wide uppercase mb-2">Recently {expanded === 'all' ? 'Posted' : expanded === 'rescued' ? 'Completed' : expanded === 'rated' ? 'Rated' : 'Completed'}</p>
                <div className="space-y-1.5">
                  {MODAL_CONFIG[expanded].items.slice(0, 8).map(d => {
                    const pickup = d.pickups?.[0];
                    return (
                      <Link key={d.id} href={`/donor/donations/${d.id}`} onClick={() => setExpanded(null)}>
                        <ListRow
                          left={<FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={36} />}
                          title={d.food_name}
                          subtitle={`${pickup?.ngos?.org_name || 'Donor'} · ${format(new Date(d.created_at), 'dd MMM yyyy')}`}
                          right={<span className="text-sm font-semibold whitespace-nowrap">{d.quantity_kg} kg</span>}
                        />
                      </Link>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No donations found.</p>
            )}
          </>
        )}
      </GlowModal>
    </div>
  );
}
