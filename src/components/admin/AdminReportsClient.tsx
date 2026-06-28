'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, BarChart, Bar
} from 'recharts';
import { Users, Building2, Package, CheckCircle, MapPin, Star, Truck, ChevronRight } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import GlowModal from '@/components/admin/GlowModal';
import GlowBadge from '@/components/admin/GlowBadge';
import { STATUS_HEX } from '@/components/admin/glowTheme';

type CardKey = 'donors' | 'ngos' | 'donations' | 'pickups';

interface Props {
  summary: { totalDonors: number; totalNGOs: number; totalDonations: number; completedPickups: number };
  topDonors: any[];
  allDonors: any[];
  verifiedNgos: any[];
  recentDonations: any[];
  deliveredPickups: any[];
  dailyActivity: { date: string; donations: number; pickups: number }[];
  monthlyKg: { month: string; kg: number }[];
}

function Stars({ rating }: { rating: number }) {
  const r = Math.round(rating);
  return <span className="text-amber-400 text-xs">{'★'.repeat(r)}<span className="text-gray-300">{'★'.repeat(5 - r)}</span></span>;
}

function Row({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/60 ring-1 ring-black/5 ${onClick ? 'cursor-pointer hover:bg-white/90 transition-colors' : ''}`}
    >
      {children}
      {onClick && <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />}
    </div>
  );
}

export default function AdminReportsClient({ summary, topDonors, allDonors, verifiedNgos, recentDonations, deliveredPickups, dailyActivity, monthlyKg }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<CardKey | null>(null);

  function goToDonations(donationId?: string) {
    setExpanded(null);
    router.push(donationId ? `/admin/donations?id=${donationId}` : '/admin/donations');
  }

  const CARDS: { key: CardKey; label: string; value: number; icon: React.ElementType; color: string }[] = [
    { key: 'donors', label: 'Active Donors', value: summary.totalDonors, icon: Users, color: 'bg-green-50 text-green-600' },
    { key: 'ngos', label: 'Verified NGOs', value: summary.totalNGOs, icon: Building2, color: 'bg-blue-50 text-blue-600' },
    { key: 'donations', label: 'Total Donations', value: summary.totalDonations, icon: Package, color: 'bg-amber-50 text-amber-600' },
    { key: 'pickups', label: 'Fulfilled Pickups', value: summary.completedPickups, icon: CheckCircle, color: 'bg-purple-50 text-purple-600' },
  ];

  const TITLES: Record<CardKey, string> = {
    donors: 'Active Donors', ngos: 'Verified NGOs', donations: 'Total Donations', pickups: 'Fulfilled Pickups',
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Platform-wide statistics</p>
      </div>

      {/* Summary cards — click any for the full detail list */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {CARDS.map(c => (
          <button
            key={c.key}
            onClick={() => setExpanded(c.key)}
            className="text-left bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer"
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${c.color}`}>
              <c.icon className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{c.value.toLocaleString()}</div>
            <div className="text-sm text-gray-500 mt-0.5">{c.label}</div>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
        <h2 className="font-semibold text-gray-900 mb-4 text-sm">Donations & Pickups (30 days)</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={dailyActivity} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={2} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="donations" stroke="#22c55e" strokeWidth={2} dot={false} name="Donations" />
            <Line type="monotone" dataKey="pickups" stroke="#3b82f6" strokeWidth={2} dot={false} name="Pickups" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
        <h2 className="font-semibold text-gray-900 mb-4 text-sm">Food Collected (6 months)</h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={monthlyKg} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip
              cursor={false}
              contentStyle={{ borderRadius: 12, border: 'none', fontSize: 12, boxShadow: '0 4px 24px rgba(71,85,105,0.35), 0 0 0 1px rgba(71,85,105,0.15)' }}
              formatter={(v: number) => [`${v} kg`, 'Collected']}
            />
            <Bar dataKey="kg" fill="#475569" radius={[4, 4, 0, 0]} name="kg collected" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Top donors table */}
      {topDonors.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 text-sm">Top Donors</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {topDonors.map((d, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <div className="w-7 h-7 rounded-full bg-brand-50 flex items-center justify-center text-brand-700 font-bold text-xs">
                  {i + 1}
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-sm text-gray-900">{d.org_name}</div>
                </div>
                <div className="text-sm font-semibold text-gray-700">{d.total_donated} kg donated</div>
                <div className="text-xs text-amber-500">⭐ {d.rating?.toFixed(1)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <GlowModal open={!!expanded} onClose={() => setExpanded(null)} title={expanded ? TITLES[expanded] : ''} maxWidth="max-w-2xl" compact>
        <div className="space-y-1.5 max-h-[70vh] overflow-y-auto pr-1">
          {expanded === 'donors' && (
            allDonors.length === 0 ? <p className="text-sm text-gray-400 text-center py-6">No donors yet.</p> :
            allDonors.map((d, i) => (
              <Row key={i} onClick={() => goToDonations()}>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{d.org_name} <span className="text-gray-400 font-normal capitalize">· {d.org_type}</span></p>
                  <p className="text-xs text-gray-500 truncate">
                    {d.profiles?.full_name}{d.profiles?.phone ? ` · ${d.profiles.phone}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-gray-800">{d.total_donated} kg</p>
                  {d.rating > 0 && <Stars rating={d.rating} />}
                </div>
                {d.profiles && <GlowBadge color={d.profiles.is_active ? '#22c55e' : '#9ca3af'}>{d.profiles.is_active ? 'Active' : 'Inactive'}</GlowBadge>}
              </Row>
            ))
          )}

          {expanded === 'ngos' && (
            verifiedNgos.length === 0 ? <p className="text-sm text-gray-400 text-center py-6">No verified NGOs yet.</p> :
            verifiedNgos.map((n, i) => (
              <Row key={i} onClick={() => goToDonations()}>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{n.org_name}</p>
                  <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                    {n.contact_person}{n.address && <><MapPin className="w-3 h-3 shrink-0" /> {n.address}</>}
                  </p>
                </div>
                <div className="text-right text-xs text-gray-500 shrink-0">
                  <p>{n.coverage_radius} km radius</p>
                  <p>{n.capacity_kg} kg capacity</p>
                </div>
              </Row>
            ))
          )}

          {expanded === 'donations' && (
            recentDonations.length === 0 ? <p className="text-sm text-gray-400 text-center py-6">No donations yet.</p> :
            recentDonations.map((d, i) => (
              <Row key={i} onClick={() => goToDonations(d.id)}>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{d.food_name}</p>
                  <p className="text-xs text-gray-500 truncate">{d.donors?.org_name} · {format(new Date(d.created_at), 'dd MMM yyyy')}</p>
                </div>
                <p className="text-sm font-semibold text-gray-700 shrink-0">{d.quantity_kg} kg</p>
                <GlowBadge color={STATUS_HEX[d.status] ?? '#9ca3af'}>{d.status.replace('_', ' ')}</GlowBadge>
              </Row>
            ))
          )}

          {expanded === 'pickups' && (
            deliveredPickups.length === 0 ? <p className="text-sm text-gray-400 text-center py-6">No fulfilled pickups yet.</p> :
            deliveredPickups.map((p, i) => (
              <Row key={i} onClick={() => goToDonations(p.donation_id)}>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{p.donations?.food_name}</p>
                  <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                    <Truck className="w-3 h-3 shrink-0" /> {p.ngos?.org_name}{p.volunteers?.name ? ` · ${p.volunteers.name}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-gray-700">{p.donations?.quantity_kg} kg</p>
                  <p className="text-[11px] text-gray-400">{p.delivered_at ? formatDistanceToNow(new Date(p.delivered_at), { addSuffix: true }) : '—'}</p>
                </div>
                {p.rating ? <Stars rating={p.rating} /> : <Star className="w-3.5 h-3.5 text-gray-300" />}
              </Row>
            ))
          )}
        </div>
      </GlowModal>
    </div>
  );
}
