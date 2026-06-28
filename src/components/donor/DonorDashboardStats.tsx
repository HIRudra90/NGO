'use client';
import { useState } from 'react';
import { Package, Clock, CheckCircle2, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import FoodIcon from '@/components/shared/FoodIcon';
import GlowStatCard from './GlowStatCard';
import GlowModal from './GlowModal';
import GlowBadge from './GlowBadge';
import { GLOW_COLORS, STATUS_HEX } from './glowTheme';

interface Donation {
  id: string;
  food_name: string;
  category: string;
  quantity_kg: number;
  status: string;
  created_at: string;
  photo_urls: string[] | null;
}

type CardKey = 'total' | 'available' | 'completed' | 'saved';

function ListRow({ left, title, subtitle, right }: { left: React.ReactNode; title: string; subtitle: string; right: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] transition-colors">
      {left}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-white text-sm truncate">{title}</p>
        <p className="text-xs text-gray-500 truncate">{subtitle}</p>
      </div>
      {right}
    </div>
  );
}

export default function DonorDashboardStats({ donations }: { donations: Donation[] }) {
  const [expanded, setExpanded] = useState<CardKey | null>(null);

  const available = donations.filter(d => d.status === 'available');
  const completed = donations.filter(d => d.status === 'completed');
  const totalKg = completed.reduce((sum, d) => sum + (d.quantity_kg || 0), 0);

  const CARDS: { key: CardKey; title: string; value: string | number; icon: string; color: string; items: Donation[]; modalTitle: string; modalIcon: React.ReactNode; statValue: string | number; statLabel: string }[] = [
    {
      key: 'total', title: 'Total Donations', value: donations.length, icon: 'package', color: GLOW_COLORS.sage,
      items: donations, modalTitle: 'Total Donations', modalIcon: <Package className="w-5 h-5" style={{ color: GLOW_COLORS.sage }} />,
      statValue: donations.length, statLabel: 'Total Donations Posted',
    },
    {
      key: 'available', title: 'Available Now', value: available.length, icon: 'clock', color: GLOW_COLORS.blue,
      items: available, modalTitle: 'Available Now', modalIcon: <Clock className="w-5 h-5" style={{ color: GLOW_COLORS.blue }} />,
      statValue: available.length, statLabel: 'Donations Awaiting Pickup',
    },
    {
      key: 'completed', title: 'Completed', value: completed.length, icon: 'check', color: GLOW_COLORS.green,
      items: completed, modalTitle: 'Completed Donations', modalIcon: <CheckCircle2 className="w-5 h-5" style={{ color: GLOW_COLORS.green }} />,
      statValue: completed.length, statLabel: 'Total Donations Completed',
    },
    {
      key: 'saved', title: 'Total Food Saved', value: `${totalKg.toFixed(1)} kg`, icon: 'trending', color: GLOW_COLORS.amber,
      items: completed, modalTitle: 'Total Food Saved', modalIcon: <TrendingUp className="w-5 h-5" style={{ color: GLOW_COLORS.amber }} />,
      statValue: `${totalKg.toFixed(1)} kg`, statLabel: 'Total Food Rescued',
    },
  ];

  const active = CARDS.find(c => c.key === expanded) ?? null;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {CARDS.map(card => (
          <GlowStatCard
            key={card.key}
            title={card.title}
            value={card.value}
            icon={card.icon}
            color={card.color}
            onClick={() => setExpanded(card.key)}
            active={expanded === card.key}
          />
        ))}
      </div>

      <GlowModal
        open={active !== null}
        onClose={() => setExpanded(null)}
        title={active?.modalTitle ?? ''}
        icon={active?.modalIcon}
        maxWidth="max-w-2xl"
      >
        {active && (
          <>
            <div className="rounded-xl p-4 mb-5" style={{ background: `${active.color}1a` }}>
              <p className="text-2xl font-bold" style={{ color: active.color }}>{active.statValue}</p>
              <p className="text-xs mt-0.5" style={{ color: `${active.color}b3` }}>{active.statLabel}</p>
            </div>

            {active.items.length > 0 ? (
              <>
                <p className="text-xs font-semibold text-gray-400 tracking-wide uppercase mb-2">Recently Added</p>
                <div className="space-y-1.5">
                  {active.items.slice(0, 8).map(d => (
                    <Link key={d.id} href={`/donor/donations/${d.id}`} onClick={() => setExpanded(null)}>
                      <ListRow
                        left={<FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={36} />}
                        title={d.food_name}
                        subtitle={format(new Date(d.created_at), 'dd MMM yyyy')}
                        right={
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold whitespace-nowrap">{d.quantity_kg} kg</span>
                            <GlowBadge color={STATUS_HEX[d.status] ?? '#9ca3af'}>{d.status.replace('_', ' ')}</GlowBadge>
                          </div>
                        }
                      />
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No donations found.</p>
            )}
          </>
        )}
      </GlowModal>
    </>
  );
}
