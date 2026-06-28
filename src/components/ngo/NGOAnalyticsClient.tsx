'use client';
import { useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, Sector,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { Package, Scale, TrendingUp, CheckCircle2, Clock, Star, Truck, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import GlowStatCard from './GlowStatCard';
import GlowModal from './GlowModal';
import GlowCard from './GlowCard';
import GlowBadge from './GlowBadge';
import { GLOW_COLORS } from './glowTheme';

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899'];

const STATUS_LABELS: Record<string, string> = {
  assigned: 'Assigned', en_route: 'En Route', arrived: 'Arrived',
  collected: 'Collected', delivered: 'Delivered',
};
const STATUS_COLORS: Record<string, string> = {
  assigned: '#3b82f6', en_route: '#f59e0b', arrived: '#f97316',
  collected: '#8b5cf6', delivered: '#22c55e',
};

interface Props {
  pickups: any[];
  chartData: { day: string; pickups: number; kg: number; pax: number }[];
  monthlyKgData: { month: string; kg: number }[];
  categoryData: { name: string; value: number }[];
  totalKg: number;
  totalPax: number;
  statusBreakdown: Record<string, number>;
  kgByCategory: { name: string; value: number }[];
  paxByCategory: Record<string, number>;
  deliveredCount: number;
  inProgressCount: number;
  recentPickups: { id: string; foodName: string; donorName: string; status: string; date: string }[];
  recentRescued: { id: string; foodName: string; donorName: string; category: string; kg: number; pax: number; date: string }[];
  pendingList: { id: string; foodName: string; donorName: string; status: string; date: string }[];
  ngoAvgRating: number;
  donorRatings: { id: string; rating: number; donorName: string; foodName: string; date: string }[];
  volunteerRatings: { id: string; rating: number; volunteerName: string; foodName: string; date: string }[];
}

type CardKey = 'pickups' | 'kg' | 'rate' | 'rating';

function Stars({ rating, size = 'w-3.5 h-3.5' }: { rating: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} className={`${size} ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-600'}`} />
      ))}
    </div>
  );
}

function ListRow({ title, subtitle, right }: { title: string; subtitle: string; right: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-white/5 rounded-xl px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{title}</p>
        <p className="text-xs text-gray-400 truncate">{subtitle}</p>
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2.5">{children}</h4>;
}

function renderActiveCategorySlice(props: any) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + 8}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      style={{ filter: `drop-shadow(0 0 10px ${fill})` }}
    />
  );
}

export default function NGOAnalyticsClient({
  pickups, chartData, monthlyKgData, categoryData, totalKg, totalPax,
  statusBreakdown, kgByCategory, paxByCategory, deliveredCount, inProgressCount,
  recentPickups, recentRescued, pendingList,
  ngoAvgRating, donorRatings, volunteerRatings,
}: Props) {
  const [expanded, setExpanded] = useState<CardKey | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const delivered = pickups.filter(p => p.status === 'delivered').length;
  const rate = pickups.length > 0 ? Math.round((delivered / pickups.length) * 100) : 0;
  const totalReviews = donorRatings.length + volunteerRatings.length;

  const totalCategoryCount = categoryData.reduce((s, c) => s + c.value, 0);
  const categoryStats = categoryData
    .map((c, i) => {
      const kg = kgByCategory.find(k => k.name === c.name)?.value ?? 0;
      return {
        name: c.name,
        count: c.value,
        kg,
        pax: paxByCategory[c.name] ?? 0,
        color: COLORS[i % COLORS.length],
        sharePct: totalCategoryCount ? Math.round((c.value / totalCategoryCount) * 100) : 0,
      };
    })
    .sort((a, b) => b.count - a.count);
  const selectedCategory = categoryStats.find(c => c.name === activeCategory) ?? categoryStats[0] ?? null;
  const selectedIndex = selectedCategory ? categoryStats.findIndex(c => c.name === selectedCategory.name) : -1;

  function open(key: CardKey) {
    setExpanded(key);
  }

  const titles: Record<CardKey, string> = {
    pickups: 'Total Pickups',
    kg: 'Food Rescued',
    rate: 'Success Rate',
    rating: 'Ratings & Reviews',
  };
  const icons: Record<CardKey, React.ReactNode> = {
    pickups: <Package className="w-5 h-5 text-blue-400" />,
    kg: <Scale className="w-5 h-5 text-green-400" />,
    rate: <TrendingUp className="w-5 h-5 text-purple-400" />,
    rating: <Star className="w-5 h-5 text-amber-400" />,
  };

  const axisTick = { fontSize: 11, fill: '#9ca3af' };
  const tooltipStyle = { borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', fontSize: 12, background: '#13112b', color: '#fff' };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-sm text-gray-400 mt-0.5">Your impact summary</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <GlowStatCard title="Total Pickups" value={pickups.length} icon={Package} color={GLOW_COLORS.blue} onClick={() => open('pickups')} active={expanded === 'pickups'} />
        <GlowStatCard
          title="Food Rescued"
          value={`${totalKg.toFixed(0)} kg`}
          sub={`Serves ~${totalPax} people`}
          icon={Scale}
          color={GLOW_COLORS.green}
          onClick={() => open('kg')}
          active={expanded === 'kg'}
        />
        <GlowStatCard title="Success Rate" value={`${rate}%`} icon={TrendingUp} color={GLOW_COLORS.purple} onClick={() => open('rate')} active={expanded === 'rate'} />
        <GlowStatCard
          title="Rating"
          value={donorRatings.length ? ngoAvgRating.toFixed(1) : 'N/A'}
          icon={Star}
          color={GLOW_COLORS.amber}
          onClick={() => open('rating')}
          active={expanded === 'rating'}
        />
      </div>

      {/* Popup with full detail content — content switches based on which card was clicked */}
      <GlowModal open={expanded !== null} onClose={() => setExpanded(null)} title={expanded ? titles[expanded] : ''} icon={expanded ? icons[expanded] : null} maxWidth="max-w-2xl">
        {expanded === 'pickups' && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-blue-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-blue-400">{pickups.length}</p>
                <p className="text-xs text-blue-300/70 mt-0.5">Total Pickups</p>
              </div>
              <div className="bg-green-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-green-400">{deliveredCount}</p>
                <p className="text-xs text-green-300/70 mt-0.5">Delivered</p>
              </div>
            </div>

            <SectionLabel>By Status</SectionLabel>
            <div className="space-y-2.5 mb-6">
              {Object.entries(statusBreakdown).map(([status, count]) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="text-sm text-gray-400 w-24 shrink-0">{STATUS_LABELS[status] ?? status}</span>
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: pickups.length ? `${(count / pickups.length) * 100}%` : '0%',
                        background: STATUS_COLORS[status] ?? '#9ca3af',
                      }}
                    />
                  </div>
                  <span className="text-sm font-semibold w-8 text-right">{count}</span>
                </div>
              ))}
              {pickups.length === 0 && <p className="text-sm text-gray-400">No pickups yet.</p>}
            </div>

            {recentPickups.length > 0 && (
              <>
                <SectionLabel>Recent Pickups</SectionLabel>
                <div className="space-y-1.5">
                  {recentPickups.map(p => (
                    <ListRow
                      key={p.id}
                      title={p.foodName}
                      subtitle={`${p.donorName} · ${formatDistanceToNow(new Date(p.date), { addSuffix: true })}`}
                      right={<GlowBadge color={STATUS_COLORS[p.status] ?? '#9ca3af'}>{STATUS_LABELS[p.status] ?? p.status}</GlowBadge>}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {expanded === 'kg' && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-green-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-green-400">{totalKg.toFixed(1)} kg</p>
                <p className="text-xs text-green-300/70 mt-0.5">Total Food Rescued</p>
              </div>
              <div className="bg-amber-500/10 rounded-xl p-4 flex flex-col">
                <p className="text-2xl font-bold text-amber-400 flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> {totalPax}
                </p>
                <p className="text-xs text-amber-300/70 mt-0.5">People Served</p>
              </div>
            </div>

            <SectionLabel>By Category</SectionLabel>
            <div className="space-y-2.5 mb-6">
              {kgByCategory.sort((a, b) => b.value - a.value).map((item, i) => (
                <div key={item.name} className="flex items-center gap-3">
                  <span className="text-sm text-gray-400 w-20 shrink-0 capitalize">{item.name}</span>
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: totalKg ? `${(item.value / totalKg) * 100}%` : '0%', background: COLORS[i % COLORS.length] }}
                    />
                  </div>
                  <span className="text-sm font-semibold w-16 text-right">{item.value.toFixed(1)} kg</span>
                  <span className="text-xs text-gray-400 w-20 text-right">~{paxByCategory[item.name] ?? 0} people</span>
                </div>
              ))}
              {kgByCategory.length === 0 && <p className="text-sm text-gray-400">No food rescued yet.</p>}
            </div>

            {recentRescued.length > 0 && (
              <>
                <SectionLabel>Recently Rescued</SectionLabel>
                <div className="space-y-1.5">
                  {recentRescued.map(p => (
                    <ListRow
                      key={p.id}
                      title={p.foodName}
                      subtitle={`${p.category[0].toUpperCase()}${p.category.slice(1)} · ${p.donorName} · ${formatDistanceToNow(new Date(p.date), { addSuffix: true })}`}
                      right={
                        <div className="text-right">
                          <p className="text-sm font-semibold whitespace-nowrap">{p.kg.toFixed(1)} kg</p>
                          <p className="text-xs text-gray-400 whitespace-nowrap">~{p.pax} people</p>
                        </div>
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {expanded === 'rate' && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-green-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-green-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> {deliveredCount}
                </p>
                <p className="text-xs text-green-300/70 mt-0.5">Delivered</p>
              </div>
              <div className="bg-amber-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" /> {inProgressCount}
                </p>
                <p className="text-xs text-amber-300/70 mt-0.5">In Progress</p>
              </div>
            </div>

            <div className="mb-2 h-2.5 bg-white/10 rounded-full overflow-hidden flex">
              <div className="h-full bg-green-500" style={{ width: `${rate}%` }} />
              <div className="h-full bg-amber-400" style={{ width: `${100 - rate}%` }} />
            </div>
            <p className="text-xs text-gray-400 mb-6">
              {deliveredCount} of {pickups.length} pickups completed all the way to delivery ({rate}%).
            </p>

            {pendingList.length > 0 && (
              <>
                <SectionLabel>Currently In Progress</SectionLabel>
                <div className="space-y-1.5">
                  {pendingList.map(p => (
                    <ListRow
                      key={p.id}
                      title={p.foodName}
                      subtitle={`${p.donorName} · ${formatDistanceToNow(new Date(p.date), { addSuffix: true })}`}
                      right={<GlowBadge color={STATUS_COLORS[p.status] ?? '#9ca3af'}>{STATUS_LABELS[p.status] ?? p.status}</GlowBadge>}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {expanded === 'rating' && (
          <>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-3xl font-bold">{donorRatings.length ? ngoAvgRating.toFixed(1) : 'N/A'}</p>
                <p className="text-xs text-gray-400 mt-0.5">{donorRatings.length} review{donorRatings.length === 1 ? '' : 's'} from donors</p>
              </div>
              {donorRatings.length > 0 && <Stars rating={Math.round(ngoAvgRating)} size="w-5 h-5" />}
            </div>

            {totalReviews === 0 ? (
              <div className="flex items-center gap-3 text-sm text-gray-400 py-6">
                <Star className="w-8 h-8 text-gray-600 shrink-0" />
                <p>No ratings yet — donors can rate your NGO and volunteers once a pickup is delivered.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <SectionLabel>From Donors ({donorRatings.length})</SectionLabel>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {donorRatings.map(r => (
                      <ListRow
                        key={r.id}
                        title={r.donorName}
                        subtitle={`${r.foodName} · ${formatDistanceToNow(new Date(r.date), { addSuffix: true })}`}
                        right={<Stars rating={r.rating} />}
                      />
                    ))}
                    {donorRatings.length === 0 && <p className="text-xs text-gray-400">No donor ratings yet.</p>}
                  </div>
                </div>

                <div>
                  <SectionLabel>
                    <span className="flex items-center gap-1.5"><Truck className="w-3.5 h-3.5" /> Volunteer Performance ({volunteerRatings.length})</span>
                  </SectionLabel>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {volunteerRatings.map(r => (
                      <ListRow
                        key={r.id}
                        title={r.volunteerName}
                        subtitle={`${r.foodName} · ${formatDistanceToNow(new Date(r.date), { addSuffix: true })}`}
                        right={<Stars rating={r.rating} />}
                      />
                    ))}
                    {volunteerRatings.length === 0 && <p className="text-xs text-gray-400">No volunteer ratings yet.</p>}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </GlowModal>

      {/* Pickups over time — every day of the last 30 days */}
      <GlowCard className="mb-6" accent={GLOW_COLORS.green}>
        <h2 className="font-semibold mb-4 text-sm">Pickups Over Time</h2>
        <ResponsiveContainer width="100%" height={320}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorPickups" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
            <XAxis dataKey="day" tick={false} axisLine={false} tickLine={false} height={10} />
            <YAxis tick={axisTick} allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area type="monotone" dataKey="pickups" stroke="#22c55e" strokeWidth={2} fill="url(#colorPickups)" name="Pickups" />
          </AreaChart>
        </ResponsiveContainer>
      </GlowCard>

      {/* Food rescued chart */}
      <GlowCard className="mb-6" accent={GLOW_COLORS.blue}>
        <h2 className="font-semibold mb-4 text-sm">Food Rescued (kg) — Monthly Total</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlyKgData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
            <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} />
            <Tooltip cursor={false} contentStyle={tooltipStyle} />
            <Bar dataKey="kg" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={48} name="kg rescued" />
          </BarChart>
        </ResponsiveContainer>
      </GlowCard>

      {/* Category breakdown */}
      <GlowCard>
        <h2 className="font-semibold mb-6">Food Category Breakdown</h2>

        {categoryStats.length === 0 || !selectedCategory ? (
          <p className="text-sm text-gray-400">No delivered donations yet.</p>
        ) : (
          <>
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="relative shrink-0" style={{ width: 220, height: 220 }}>
                <PieChart width={220} height={220}>
                  <Pie
                    data={categoryStats}
                    dataKey="count"
                    nameKey="name"
                    cx={110}
                    cy={110}
                    innerRadius={60}
                    outerRadius={92}
                    paddingAngle={3}
                    activeIndex={selectedIndex}
                    activeShape={renderActiveCategorySlice}
                    onMouseEnter={(_, i) => setActiveCategory(categoryStats[i].name)}
                    onClick={(_, i) => setActiveCategory(categoryStats[i].name)}
                  >
                    {categoryStats.map(c => (
                      <Cell key={c.name} fill={c.color} stroke="none" style={{ cursor: 'pointer' }} />
                    ))}
                  </Pie>
                </PieChart>
                <div
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap pointer-events-none"
                  style={{ background: 'rgba(10,10,25,0.92)', border: `1px solid ${selectedCategory.color}`, color: selectedCategory.color }}
                >
                  {selectedCategory.name.charAt(0).toUpperCase() + selectedCategory.name.slice(1)} : {selectedCategory.kg.toFixed(1)} kg
                </div>
              </div>

              <div className="flex-1 w-full space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: selectedCategory.color }} />
                  <h3 className="text-lg font-bold capitalize">{selectedCategory.name}</h3>
                  <GlowBadge color={selectedCategory.color}>
                    {selectedCategory.count} pickup{selectedCategory.count === 1 ? '' : 's'}
                  </GlowBadge>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-gray-400 mb-1.5">
                    <span>Share of Total Pickups</span>
                    <span className="font-semibold" style={{ color: selectedCategory.color }}>{selectedCategory.sharePct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${selectedCategory.sharePct}%`, background: selectedCategory.color }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[11px] text-gray-400">kg Rescued</p>
                    <p className="text-base font-bold mt-0.5">{selectedCategory.kg.toFixed(1)} kg</p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[11px] text-gray-400">% of Total kg</p>
                    <p className="text-base font-bold mt-0.5 text-emerald-400">
                      {totalKg ? Math.round((selectedCategory.kg / totalKg) * 100) : 0}%
                    </p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[11px] text-gray-400">Pickups</p>
                    <p className="text-base font-bold mt-0.5 text-blue-400">{selectedCategory.count}</p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[11px] text-gray-400">Avg kg / Pickup</p>
                    <p className="text-base font-bold mt-0.5 text-amber-400">
                      {selectedCategory.count ? (selectedCategory.kg / selectedCategory.count).toFixed(1) : '0.0'} kg
                    </p>
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <p className="text-[11px] text-gray-400 mb-1">Insight</p>
                  <p className="text-sm text-gray-200">
                    {selectedCategory.count} pickup{selectedCategory.count === 1 ? '' : 's'} of {selectedCategory.name} food, totaling{' '}
                    {selectedCategory.kg.toFixed(1)} kg rescued (~{selectedCategory.pax} people served).
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 pt-4 border-t border-white/10">
              {categoryStats.map(c => (
                <button key={c.name} type="button" onClick={() => setActiveCategory(c.name)} className="flex items-center gap-2 text-sm">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                  <span className={`capitalize ${c.name === selectedCategory.name ? 'text-white font-semibold' : 'text-gray-400'}`}>
                    {c.name}
                  </span>
                  <span className="font-semibold" style={{ color: c.color }}>{c.sharePct}%</span>
                </button>
              ))}
            </div>
          </>
        )}
      </GlowCard>
    </div>
  );
}
