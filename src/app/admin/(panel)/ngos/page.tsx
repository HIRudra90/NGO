'use client';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck, ShieldX, FileText, MapPin, Phone, User, Loader2, Eye,
  Package, CheckCircle2, Scale, Star, Truck, Trash2, Building2, Clock,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';
import GlowModal from '@/components/admin/GlowModal';
import GlowBadge from '@/components/admin/GlowBadge';
import { GLOW_COLORS } from '@/components/admin/glowTheme';

interface NgoStats {
  totalPickups: number;
  delivered: number;
  kg: number;
  avgRating: number | null;
  ratingCount: number;
  volunteers: number;
}

interface Ngo {
  id: string;
  user_id: string;
  org_name: string;
  registration_no: string | null;
  contact_person: string | null;
  address: string | null;
  coverage_radius: number;
  capacity_kg: number;
  is_verified: boolean;
  verification_status: 'pending' | 'verified' | 'rejected';
  verification_doc_url: string | null;
  verified_at: string | null;
  rejected_at: string | null;
  created_at: string;
  profiles: { full_name: string; phone: string | null; is_active: boolean } | null;
  stats: NgoStats;
}

const STATUS_BADGE: Record<string, { color: string; label: string }> = {
  pending: { color: '#f59e0b', label: 'Pending' },
  verified: { color: '#22c55e', label: 'Verified' },
  rejected: { color: '#ef4444', label: 'Rejected' },
};

// Falls back to "pending" if verification_status is missing/unrecognized — e.g. the
// 004_ngo_verification_status.sql migration hasn't been run against this database yet,
// or (for older rows) is_verified=true but the new column was never backfilled.
function statusOf(ngo: Ngo): 'pending' | 'verified' | 'rejected' {
  if (ngo.verification_status && STATUS_BADGE[ngo.verification_status]) return ngo.verification_status;
  return ngo.is_verified ? 'verified' : 'pending';
}

export default function AdminNGOsPage() {
  const [ngos, setNGOs] = useState<Ngo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('pending');
  const [selected, setSelected] = useState<Ngo | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => { loadNGOs(); }, []);

  async function loadNGOs() {
    setLoading(true);
    const res = await fetch('/api/admin/ngos');
    const data = await res.json();
    if (res.ok) setNGOs(data.ngos);
    setLoading(false);
  }

  async function setStatus(id: string, action: 'verify' | 'reject' | 'pending') {
    setProcessing(id);
    const res = await fetch(`/api/admin/ngos/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || 'Failed');
    else {
      toast.success(action === 'verify' ? '✅ NGO verified!' : action === 'reject' ? '❌ NGO rejected' : 'Reverted to pending');
      setSelected(null);
      loadNGOs();
    }
    setProcessing(null);
  }

  async function deleteNgo(ngo: Ngo) {
    if (!confirm(`Permanently delete "${ngo.org_name}"? This removes their login and profile.`)) return;
    setProcessing(ngo.id);
    const res = await fetch(`/api/admin/ngos/${ngo.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || 'Failed');
    else { toast.success('NGO deleted'); setSelected(null); loadNGOs(); }
    setProcessing(null);
  }

  const counts = {
    all: ngos.length,
    pending: ngos.filter(n => statusOf(n) === 'pending').length,
    verified: ngos.filter(n => statusOf(n) === 'verified').length,
    rejected: ngos.filter(n => statusOf(n) === 'rejected').length,
  };
  const filtered = filter === 'all' ? ngos : ngos.filter(n => statusOf(n) === filter);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-slate-500" /> NGO Management
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">{counts.pending} pending verification</p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {(['all', 'pending', 'verified', 'rejected'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              filter === f ? 'bg-slate-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
            <span className="ml-2 text-xs opacity-70">{counts[f]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ngo, i) => {
            const badge = STATUS_BADGE[statusOf(ngo)];
            return (
              <motion.div
                key={ngo.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setSelected(ngo)}
              >
                <GlowCard
                  className="cursor-pointer hover:-translate-y-0.5 transition-transform"
                  accent={statusOf(ngo) === 'pending' ? '#f59e0b' : undefined}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${badge.color}1f` }}>
                        <Building2 className="w-5 h-5" style={{ color: badge.color }} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-900 truncate">{ngo.org_name}</h3>
                          <GlowBadge color={badge.color}>{badge.label}</GlowBadge>
                        </div>
                        <p className="text-xs text-gray-400 truncate">
                          {ngo.contact_person || ngo.profiles?.full_name || 'No contact'} · Joined {formatDistanceToNow(new Date(ngo.created_at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-4 text-xs text-gray-500 shrink-0">
                      <span className="flex items-center gap-1"><Package className="w-3.5 h-3.5 text-gray-400" /> {ngo.stats.delivered}</span>
                      <span className="flex items-center gap-1"><Scale className="w-3.5 h-3.5 text-gray-400" /> {ngo.stats.kg} kg</span>
                      <span className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-400" /> {ngo.stats.avgRating ?? '—'}
                      </span>
                    </div>
                  </div>
                </GlowCard>
              </motion.div>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-gray-400 text-sm">
              {filter === 'pending' ? 'No pending NGOs 🎉' : 'No NGOs found'}
            </div>
          )}
        </div>
      )}

      <NgoDetailModal
        ngo={selected}
        processing={processing}
        onClose={() => setSelected(null)}
        onSetStatus={setStatus}
        onDelete={deleteNgo}
      />
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-amber-400 text-sm">
      {'★'.repeat(Math.round(rating))}<span className="text-gray-300">{'★'.repeat(5 - Math.round(rating))}</span>
    </span>
  );
}

function StatTile({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="bg-white/60 rounded-xl p-3 ring-1 ring-black/5 text-center">
      <div className="flex items-center justify-center mb-1">{icon}</div>
      <p className="text-lg font-bold text-gray-900">{value}</p>
      <p className="text-[11px] text-gray-400">{label}</p>
    </div>
  );
}

function NgoDetailModal({
  ngo, processing, onClose, onSetStatus, onDelete,
}: {
  ngo: Ngo | null;
  processing: string | null;
  onClose: () => void;
  onSetStatus: (id: string, action: 'verify' | 'reject' | 'pending') => void;
  onDelete: (ngo: Ngo) => void;
}) {
  if (!ngo) return null;
  const status = statusOf(ngo);
  const badge = STATUS_BADGE[status];
  const busy = processing === ngo.id;

  return (
    <GlowModal open={!!ngo} onClose={onClose} title={ngo.org_name} icon={<Building2 className="w-5 h-5" style={{ color: GLOW_COLORS.steel }} />} maxWidth="max-w-2xl" compact>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <GlowBadge color={badge.color}>{badge.label}</GlowBadge>
          {ngo.profiles && <GlowBadge color={ngo.profiles.is_active ? GLOW_COLORS.green : '#9ca3af'}>{ngo.profiles.is_active ? 'Active account' : 'Inactive account'}</GlowBadge>}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <StatTile icon={<Package className="w-4 h-4 text-blue-500" />} value={ngo.stats.totalPickups} label="Pickups" />
          <StatTile icon={<CheckCircle2 className="w-4 h-4 text-green-500" />} value={ngo.stats.delivered} label="Delivered" />
          <StatTile icon={<Scale className="w-4 h-4 text-amber-500" />} value={`${ngo.stats.kg} kg`} label="Collected" />
          <StatTile
            icon={<Star className="w-4 h-4 text-amber-400" />}
            value={ngo.stats.avgRating ? <Stars rating={ngo.stats.avgRating} /> : '—'}
            label={ngo.stats.ratingCount ? `${ngo.stats.avgRating} (${ngo.stats.ratingCount})` : 'No ratings'}
          />
        </div>

        {/* Profile */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1 flex items-center gap-1">
            <FileText className="w-3 h-3" /> Profile
          </p>
          <div className="bg-white/60 rounded-lg p-2.5 ring-1 ring-black/5 space-y-1 text-xs">
            <div className="grid grid-cols-2 gap-2">
              {ngo.contact_person && <p className="text-gray-600 flex items-center gap-1.5"><User className="w-3 h-3 text-gray-400 shrink-0" /> {ngo.contact_person}</p>}
              {ngo.profiles?.phone && <p className="text-gray-600 flex items-center gap-1.5"><Phone className="w-3 h-3 text-gray-400 shrink-0" /> {ngo.profiles.phone}</p>}
              {ngo.registration_no && <p className="text-gray-600 flex items-center gap-1.5"><FileText className="w-3 h-3 text-gray-400 shrink-0" /> ROC: {ngo.registration_no}</p>}
              <p className="text-gray-600 flex items-center gap-1.5"><Truck className="w-3 h-3 text-gray-400 shrink-0" /> {ngo.stats.volunteers} volunteer{ngo.stats.volunteers === 1 ? '' : 's'}</p>
            </div>
            {ngo.address && <p className="text-gray-600 flex items-center gap-1.5 pt-0.5"><MapPin className="w-3 h-3 text-gray-400 shrink-0" /> {ngo.address}</p>}
            <p className="text-gray-500 pt-0.5">Coverage: {ngo.coverage_radius} km · Capacity: {ngo.capacity_kg} kg</p>
            {ngo.verification_doc_url && (
              <a href={ngo.verification_doc_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline pt-0.5">
                <Eye className="w-3 h-3" /> View Verification Document
              </a>
            )}
            <p className="text-gray-400 flex items-center gap-1.5 pt-0.5">
              <Clock className="w-3 h-3 shrink-0" /> Registered {formatDistanceToNow(new Date(ngo.created_at), { addSuffix: true })}
              {ngo.verified_at && ` · Verified ${format(new Date(ngo.verified_at), 'dd MMM yyyy')}`}
              {ngo.rejected_at && ` · Rejected ${format(new Date(ngo.rejected_at), 'dd MMM yyyy')}`}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          {status !== 'verified' && (
            <button onClick={() => onSetStatus(ngo.id, 'verify')} disabled={busy}
              className="flex-1 py-2 rounded-xl bg-green-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-green-700 transition-colors disabled:opacity-50">
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><ShieldCheck className="w-3.5 h-3.5" /> Verify</>}
            </button>
          )}
          {status === 'pending' && (
            <button onClick={() => onSetStatus(ngo.id, 'reject')} disabled={busy}
              className="flex-1 py-2 rounded-xl border border-red-200 text-red-500 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-red-50 transition-colors disabled:opacity-50">
              <ShieldX className="w-3.5 h-3.5" /> Reject
            </button>
          )}
          {status === 'verified' && (
            <button onClick={() => onSetStatus(ngo.id, 'pending')} disabled={busy}
              className="flex-1 py-2 rounded-xl border border-amber-200 text-amber-600 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-amber-50 transition-colors disabled:opacity-50">
              <ShieldX className="w-3.5 h-3.5" /> Revoke
            </button>
          )}
          {status === 'rejected' && (
            <button onClick={() => onSetStatus(ngo.id, 'pending')} disabled={busy}
              className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-gray-50 transition-colors disabled:opacity-50">
              Move to Pending
            </button>
          )}
          <button onClick={() => onDelete(ngo)} disabled={busy}
            className="px-3 py-2 rounded-xl border border-red-200 text-red-500 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-red-50 transition-colors disabled:opacity-50">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </GlowModal>
  );
}
