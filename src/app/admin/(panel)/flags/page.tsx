'use client';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Flag, CheckCircle, Eye, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { StatusBadge } from '@/components/shared/StatusBadge';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';

export default function AdminFlagsPage() {
  const [flags, setFlags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'open' | 'reviewed' | 'resolved' | 'all'>('open');
  const [selected, setSelected] = useState<any | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => { loadFlags(); }, []);

  async function loadFlags() {
    setLoading(true);
    const res = await fetch('/api/admin/flags');
    const data = await res.json();
    if (res.ok) setFlags(data.flags);
    setLoading(false);
  }

  async function updateFlag(id: string, status: string) {
    setProcessing(true);
    const res = await fetch(`/api/admin/flags/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, admin_note: adminNote || null }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || 'Failed');
    else toast.success(`Flag ${status}`);
    setSelected(null);
    setAdminNote('');
    loadFlags();
    setProcessing(false);
  }

  const filtered = flags.filter(f => filter === 'all' || f.status === filter);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Flags & Complaints</h1>
        <p className="text-sm text-gray-500 mt-0.5">{flags.filter(f => f.status === 'open').length} open</p>
      </div>

      <div className="flex gap-2 mb-6">
        {(['open', 'reviewed', 'resolved', 'all'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              filter === f ? 'bg-slate-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
          ) : filtered.map((flag, i) => (
            <motion.div
              key={flag.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => { setSelected(flag); setAdminNote(flag.admin_note || ''); }}
            >
              <GlowCard
                className={`cursor-pointer hover:-translate-y-0.5 transition-all ${selected?.id === flag.id ? 'ring-2 ring-slate-300' : ''}`}
                accent={selected?.id === flag.id ? '#475569' : undefined}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="font-semibold text-sm text-gray-900 capitalize">{flag.entity_type} flagged</span>
                  </div>
                  <StatusBadge status={flag.status} size="xs" />
                </div>
                <p className="text-sm text-gray-600 mt-2">{flag.reason}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-gray-400">
                    By {flag.profiles?.full_name || 'Anonymous'} · {formatDistanceToNow(new Date(flag.created_at), { addSuffix: true })}
                  </span>
                  {flag.admin_note && (
                    <span className="text-xs text-gray-400 flex items-center gap-1"><Eye className="w-3 h-3" />Note added</span>
                  )}
                </div>
              </GlowCard>
            </motion.div>
          ))}
          {filtered.length === 0 && !loading && (
            <div className="py-12 text-center text-gray-400 text-sm">
              {filter === 'open' ? '🎉 No open flags!' : 'No flags found'}
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}>
            <GlowCard>
              <h3 className="font-bold text-gray-900 mb-4">Review Flag</h3>
              <div className="space-y-3 mb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Type</span>
                  <span className="font-medium capitalize">{selected.entity_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status</span>
                  <StatusBadge status={selected.status} size="xs" />
                </div>
                <div>
                  <span className="text-gray-400 block mb-1">Reason</span>
                  <p className="text-gray-700 bg-white/60 rounded-lg p-3 text-xs">{selected.reason}</p>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Admin Note</label>
                <textarea
                  className="input-base text-sm"
                  rows={3}
                  placeholder="Add your review note..."
                  value={adminNote}
                  onChange={e => setAdminNote(e.target.value)}
                />
              </div>
              <div className="space-y-2 mt-4">
                {selected.status === 'open' && (
                  <button onClick={() => updateFlag(selected.id, 'reviewed')} disabled={processing} className="w-full py-2 text-sm rounded-xl border border-gray-300 text-gray-700 font-semibold flex items-center justify-center gap-1.5 hover:bg-white/60 transition-colors disabled:opacity-50">
                    <Eye className="w-3.5 h-3.5" /> Mark Reviewed
                  </button>
                )}
                {selected.status !== 'resolved' && (
                  <button onClick={() => updateFlag(selected.id, 'resolved')} disabled={processing} className="w-full py-2 text-sm rounded-xl bg-slate-700 text-white font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-800 transition-colors disabled:opacity-50">
                    <CheckCircle className="w-3.5 h-3.5" /> Resolve
                  </button>
                )}
              </div>
            </GlowCard>
          </motion.div>
        )}
      </div>
    </div>
  );
}
