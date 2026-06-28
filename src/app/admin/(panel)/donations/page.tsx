'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Package, AlertTriangle, Trash2, RefreshCw, MapPin, Phone, User,
  Building2, Truck, Star, Calendar, FileText,
} from 'lucide-react';
import FoodIcon from '@/components/shared/FoodIcon';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';
import GlowModal from '@/components/admin/GlowModal';
import GlowBadge from '@/components/admin/GlowBadge';
import { GLOW_COLORS, STATUS_HEX } from '@/components/admin/glowTheme';

interface Pickup {
  id: string;
  status: string;
  notes: string | null;
  pickup_at: string | null;
  delivered_at: string | null;
  rating: number | null;
  volunteer_rating: number | null;
  food_rating: number | null;
  donor_rating: number | null;
  ngos: { org_name: string; contact_person: string | null; address: string | null } | null;
  volunteers: { name: string; phone: string | null; vehicle: string | null; plate_no: string | null } | null;
}

interface AdminDonation {
  id: string;
  food_name: string;
  category: string;
  quantity_kg: number;
  quantity_pax: number | null;
  description: string | null;
  status: string;
  is_urgent: boolean;
  created_at: string;
  updated_at: string;
  expires_at: string;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickup_from: string | null;
  photo_urls: string[] | null;
  donors: { org_name: string; org_type: string; address: string | null; rating: number | null; profiles: { full_name: string; phone: string | null } | null } | null;
  pickups: Pickup[];
}

const STATUS_COLORS: Record<string, string> = {
  available: 'bg-green-100 text-green-700',
  accepted: 'bg-blue-100 text-blue-700',
  in_transit: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-purple-100 text-purple-700',
  expired: 'bg-gray-100 text-gray-500',
  cancelled: 'bg-red-100 text-red-500',
};

function AdminDonationsPageInner() {
  const searchParams = useSearchParams();
  const [donations, setDonations] = useState<AdminDonation[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AdminDonation | null>(null);
  const PAGE_SIZE = 20;

  useEffect(() => { fetchDonations(); }, [page, statusFilter]);

  // Deep link from elsewhere in the admin panel (e.g. Reports popups) — open this exact
  // donation's detail modal on load, independent of whatever filter/page it'd normally be on.
  useEffect(() => {
    const id = searchParams.get('id');
    if (!id) return;
    fetch(`/api/admin/donations/${id}`)
      .then(res => res.json())
      .then(data => { if (data.donation) setSelected(data.donation); });
  }, [searchParams]);

  async function fetchDonations() {
    setLoading(true);
    const res = await fetch(`/api/admin/donations?status=${statusFilter}&page=${page}`);
    const data = await res.json();
    if (res.ok) {
      setDonations(data.donations || []);
      // Real counts across the whole table — independent of the status filter/page
      // currently applied above, so switching tabs never zeroes out the others.
      setStatusCounts(data.statusCounts || {});
    }
    setLoading(false);
  }

  async function cancelDonation(id: string) {
    if (!confirm('Cancel this donation?')) return;
    const res = await fetch(`/api/admin/donations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || 'Failed');
    else { toast.success('Donation cancelled'); setSelected(null); fetchDonations(); }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Package className="w-6 h-6 text-slate-500" /> All Donations
          </h1>
          <p className="text-gray-500 text-sm mt-1">Monitor and manage all food donations</p>
        </div>
        <button onClick={fetchDonations} className="p-2 hover:bg-white/60 rounded-lg transition-colors">
          <RefreshCw className={`w-5 h-5 text-gray-500 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {['available', 'accepted', 'in_transit', 'completed', 'expired', 'cancelled'].map(s => (
          <button key={s} onClick={() => { setStatusFilter(statusFilter === s ? 'all' : s); setPage(0); }}
            className={`p-3 rounded-xl border text-center transition-all
              ${statusFilter === s ? 'border-slate-400 bg-white' : 'bg-white/60 border-gray-200 hover:border-gray-300'}`}>
            <p className="text-xl font-bold text-gray-800">{statusCounts[s] || 0}</p>
            <p className="text-xs text-gray-500 capitalize mt-0.5">{s.replace('_', ' ')}</p>
          </button>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(0); }} className="input-base w-48">
          <option value="all">All Status</option>
          {['available', 'accepted', 'in_transit', 'completed', 'expired', 'cancelled'].map(s => (
            <option key={s} value={s} className="capitalize">{s.replace('_', ' ')}</option>
          ))}
        </select>
      </div>

      {/* Mobile card list — below md, the 8-column table is replaced with a compact stacked
          card per donation showing only the highest-priority fields, instead of forcing
          horizontal scroll or cramming everything in. */}
      <div className="block md:hidden space-y-2.5">
        {loading ? (
          [1, 2, 3].map(i => (
            <GlowCard key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200/60 rounded w-1/2 mb-2" />
              <div className="h-3 bg-gray-200/60 rounded w-1/3" />
            </GlowCard>
          ))
        ) : donations.length === 0 ? (
          <GlowCard className="text-center py-10 text-gray-400">No donations found</GlowCard>
        ) : donations.map((donation, i) => {
          const pickup = donation.pickups?.[0];
          const isExpired = new Date(donation.expires_at) < new Date();
          return (
            <motion.div key={donation.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <GlowCard onClick={() => setSelected(donation)} className="cursor-pointer active:scale-[0.99] transition-transform">
                <div className="flex items-start gap-3">
                  <FoodIcon category={donation.category} photoUrl={donation.photo_urls?.[0]} size={36} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-gray-900 truncate">{donation.food_name}</p>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_COLORS[donation.status]}`}>
                        {donation.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 truncate">{donation.donors?.org_name} · {donation.quantity_kg} kg</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className={`text-[11px] ${isExpired ? 'text-red-500' : 'text-gray-400'}`}>
                        Expires {format(new Date(donation.expires_at), 'dd MMM, HH:mm')}
                      </span>
                      {donation.is_urgent && (
                        <span className="text-[11px] text-red-500 flex items-center gap-0.5 shrink-0">
                          <AlertTriangle className="w-3 h-3" /> urgent
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </GlowCard>
            </motion.div>
          );
        })}
      </div>

      {/* Table — md: and up only */}
      <GlowCard className="p-0 overflow-hidden hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-white/40 border-b border-gray-200/60">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Food</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Donor</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Qty</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">NGO</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Expires</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Posted</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/60">
              {loading ? (
                [1,2,3,4,5].map(i => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-24" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-32" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-12" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-16" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-24" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-20" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200/60 rounded w-20" /></td>
                    <td className="px-4 py-3" />
                  </tr>
                ))
              ) : donations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">
                    No donations found
                  </td>
                </tr>
              ) : donations.map((donation, i) => {
                const pickup = donation.pickups?.[0];
                const isExpired = new Date(donation.expires_at) < new Date();
                return (
                  <motion.tr key={donation.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                    onClick={() => setSelected(donation)}
                    className="hover:bg-white/40 transition-colors cursor-pointer">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FoodIcon category={donation.category} photoUrl={donation.photo_urls?.[0]} size={32} />
                        <div>
                          <p className="font-medium text-gray-900">{donation.food_name}</p>
                          {donation.is_urgent && (
                            <span className="text-xs text-red-500 flex items-center gap-0.5">
                              <AlertTriangle className="w-3 h-3" /> urgent
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-800">{donation.donors?.org_name}</p>
                      <p className="text-xs text-gray-400 capitalize">{donation.donors?.org_type}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{donation.quantity_kg} kg</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[donation.status]}`}>
                        {donation.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{pickup?.ngos?.org_name || '—'}</td>
                    <td className={`px-4 py-3 text-xs ${isExpired ? 'text-red-500' : 'text-gray-500'}`}>
                      {format(new Date(donation.expires_at), 'dd MMM, HH:mm')}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {format(new Date(donation.created_at), 'dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {['available', 'accepted'].includes(donation.status) && (
                          <button onClick={(e) => { e.stopPropagation(); cancelDonation(donation.id); }}
                            className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg transition-colors"
                            title="Cancel">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200/60">
          <p className="text-xs text-gray-400">Showing {donations.length} results</p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
              className="px-3 py-1.5 text-xs bg-white/70 hover:bg-white rounded-lg disabled:opacity-40 transition-colors">
              Previous
            </button>
            <span className="px-3 py-1.5 text-xs text-gray-500">Page {page + 1}</span>
            <button onClick={() => setPage(p => p + 1)} disabled={donations.length < PAGE_SIZE}
              className="px-3 py-1.5 text-xs bg-white/70 hover:bg-white rounded-lg disabled:opacity-40 transition-colors">
              Next
            </button>
          </div>
        </div>
      </GlowCard>

      <DonationDetailModal donation={selected} onClose={() => setSelected(null)} onCancel={cancelDonation} />
    </div>
  );
}

export default function AdminDonationsPage() {
  return (
    <Suspense>
      <AdminDonationsPageInner />
    </Suspense>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-amber-400 text-xs">
      {'★'.repeat(rating)}<span className="text-gray-300">{'★'.repeat(5 - rating)}</span>
    </span>
  );
}

function DonationDetailModal({ donation, onClose, onCancel }: { donation: AdminDonation | null; onClose: () => void; onCancel: (id: string) => void }) {
  if (!donation) return null;
  const pickup = donation.pickups?.[0];

  return (
    <GlowModal
      open={!!donation}
      onClose={onClose}
      title={donation.food_name}
      icon={<Package className="w-5 h-5" style={{ color: GLOW_COLORS.steel }} />}
      maxWidth="max-w-2xl"
      compact
    >
      <div className="space-y-3">
        {/* Header row: photo + status + qty/category */}
        <div className="flex gap-3 items-center">
          {donation.photo_urls && donation.photo_urls.length > 0 ? (
            <Image src={donation.photo_urls[0]} alt="" width={64} height={64} className="w-16 h-16 rounded-xl object-cover shrink-0 ring-1 ring-black/5" />
          ) : (
            <div className="w-16 h-16 rounded-xl shrink-0 bg-white/70 ring-1 ring-black/5 flex items-center justify-center">
              <Package className="w-6 h-6 text-gray-300" />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <GlowBadge color={STATUS_HEX[donation.status] ?? '#9ca3af'}>{donation.status.replace('_', ' ')}</GlowBadge>
              {donation.is_urgent && <GlowBadge color="#ef4444"><AlertTriangle className="w-3 h-3 inline mr-1" />Urgent</GlowBadge>}
              {pickup?.ngos && (
                <GlowBadge color={pickup.status === 'delivered' ? GLOW_COLORS.green : GLOW_COLORS.blue}>
                  {pickup.status.replace('_', ' ')}
                </GlowBadge>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="flex items-center gap-1"><Package className="w-3.5 h-3.5 text-gray-400" /> <span className="font-semibold text-gray-900">{donation.quantity_kg} kg</span></span>
              {donation.quantity_pax && <span className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-gray-400" /> {donation.quantity_pax} pax</span>}
              <span className="capitalize px-2 py-0.5 rounded-full bg-white/70 text-gray-600">{donation.category}</span>
            </div>
          </div>
        </div>

        {donation.description && (
          <div className="rounded-lg p-2.5 bg-white/60 ring-1 ring-black/5 flex items-start gap-2">
            <FileText className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
            <p className="text-xs text-gray-600 leading-relaxed">{donation.description}</p>
          </div>
        )}

        {/* Donor + Pickup side by side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Section icon={<Building2 className="w-3 h-3" />} label="Donor">
            <p className="font-semibold text-gray-900 text-sm">{donation.donors?.org_name}</p>
            <p className="text-gray-400 text-[11px] capitalize -mt-0.5 mb-1">{donation.donors?.org_type}</p>
            {donation.donors?.profiles?.full_name && (
              <p className="text-gray-600 flex items-center gap-1.5"><User className="w-3 h-3 text-gray-400 shrink-0" /> {donation.donors.profiles.full_name}</p>
            )}
            {donation.donors?.profiles?.phone && (
              <p className="text-gray-600 flex items-center gap-1.5"><Phone className="w-3 h-3 text-gray-400 shrink-0" /> {donation.donors.profiles.phone}</p>
            )}
          </Section>

          <Section icon={<MapPin className="w-3 h-3" />} label="Pickup Location">
            {donation.pickup_address ? (
              <p className="text-gray-600 line-clamp-3">{donation.pickup_address}</p>
            ) : (
              <p className="text-gray-400">No address on file</p>
            )}
            <p className="text-gray-500 flex items-center gap-1.5 pt-1"><Calendar className="w-3 h-3 text-gray-400 shrink-0" /> Expires {format(new Date(donation.expires_at), 'dd MMM, HH:mm')}</p>
          </Section>
        </div>

        {/* NGO / Volunteer / pickup progress */}
        {pickup && (
          <Section icon={<Truck className="w-3 h-3" />} label="Pickup & Delivery">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
              <div>
                <p className="text-gray-400 text-[10px] uppercase tracking-wide mb-0.5">NGO</p>
                <p className="text-gray-800 font-medium">{pickup.ngos?.org_name || '—'}</p>
                {pickup.ngos?.contact_person && <p className="text-gray-500">{pickup.ngos.contact_person}</p>}
              </div>
              <div>
                <p className="text-gray-400 text-[10px] uppercase tracking-wide mb-0.5">Volunteer</p>
                <p className="text-gray-800 font-medium">{pickup.volunteers?.name || '—'}</p>
                {pickup.volunteers?.vehicle && (
                  <p className="text-gray-500">{pickup.volunteers.vehicle}{pickup.volunteers.plate_no ? ` (${pickup.volunteers.plate_no})` : ''}</p>
                )}
              </div>
            </div>

            {(pickup.pickup_at || pickup.delivered_at) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-500 border-t border-black/5 pt-2 mb-1">
                {pickup.pickup_at && <span className="flex items-center gap-1.5"><Truck className="w-3 h-3 text-gray-400" /> Picked up {formatDistanceToNow(new Date(pickup.pickup_at), { addSuffix: true })}</span>}
                {pickup.delivered_at && <span className="flex items-center gap-1.5"><Package className="w-3 h-3 text-gray-400" /> Delivered {formatDistanceToNow(new Date(pickup.delivered_at), { addSuffix: true })}</span>}
              </div>
            )}
            {pickup.notes && <p className="text-gray-600 italic border-t border-black/5 pt-2 mb-1">"{pickup.notes}"</p>}
            {(pickup.food_rating || pickup.donor_rating || pickup.volunteer_rating) && (
              <div className="flex flex-wrap gap-4 border-t border-black/5 pt-2">
                {pickup.food_rating && <span className="flex items-center gap-1.5 text-gray-500">Food <Stars rating={pickup.food_rating} /></span>}
                {pickup.donor_rating && <span className="flex items-center gap-1.5 text-gray-500">Donor <Stars rating={pickup.donor_rating} /></span>}
                {pickup.volunteer_rating && <span className="flex items-center gap-1.5 text-gray-500">Volunteer <Stars rating={pickup.volunteer_rating} /></span>}
              </div>
            )}
          </Section>
        )}

        {/* Timestamps */}
        <div className="flex items-center justify-between text-[11px] text-gray-400 border-t border-black/5 pt-2.5">
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Posted {format(new Date(donation.created_at), 'dd MMM yyyy, HH:mm')}</span>
          <span>Updated {formatDistanceToNow(new Date(donation.updated_at), { addSuffix: true })}</span>
        </div>

        {['available', 'accepted'].includes(donation.status) && (
          <button
            onClick={() => onCancel(donation.id)}
            className="w-full py-2 rounded-xl border border-red-200 text-red-500 text-xs font-semibold hover:bg-red-50 transition-colors flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Cancel Donation
          </button>
        )}
      </div>
    </GlowModal>
  );
}

function Section({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1 flex items-center gap-1">
        {icon} {label}
      </p>
      <div className="bg-white/60 rounded-lg p-2.5 ring-1 ring-black/5 space-y-0.5 text-xs">
        {children}
      </div>
    </div>
  );
}
