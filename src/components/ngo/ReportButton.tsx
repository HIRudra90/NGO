'use client';
import { useState } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowModal from './GlowModal';
import GlowButton from './GlowButton';
import { GLOW_COLORS } from './glowTheme';

export interface ReportTarget {
  type: 'donor' | 'ngo' | 'donation';
  id: string;
  label: string;
}

/** "Report" trigger + modal, used across the NGO portal. Pass one target (e.g. just the
 * donor on a pickup) or several (e.g. the donor AND the donation) — with more than one, the
 * modal shows a small picker so the report is filed against the right entity. */
export default function ReportButton({ targets, buttonLabel = 'Report' }: { targets: ReportTarget[]; buttonLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [targetIdx, setTargetIdx] = useState(0);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (targets.length === 0) return null;
  const target = targets[targetIdx];

  function close() {
    setOpen(false);
    setReason('');
    setTargetIdx(0);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 10) {
      toast.error('Please describe the issue in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    const res = await fetch('/api/flags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity_type: target.type, entity_id: target.id, reason }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) { toast.error(data.error || 'Failed to submit report'); return; }
    toast.success('Report submitted — our team will review it.');
    close();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-red-400 transition-colors"
      >
        <Flag className="w-3.5 h-3.5" /> {buttonLabel}
      </button>

      <GlowModal open={open} onClose={close} title="Report an Issue" icon={<Flag className="w-5 h-5 text-red-400" />} compact>
        <form onSubmit={submit} className="space-y-4">
          {targets.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">What are you reporting?</label>
              <div className="flex gap-2">
                {targets.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setTargetIdx(i)}
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-semibold capitalize transition-colors ${
                      targetIdx === i ? 'text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                    style={targetIdx === i ? { background: GLOW_COLORS.indigo } : undefined}
                  >
                    {t.type}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-400">
            Reporting <span className="text-white font-medium">{target.label}</span>. Your report goes straight to the FoodLink admin team.
          </p>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">What happened?</label>
            <textarea
              className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-transparent transition-all duration-150 resize-none"
              rows={4}
              maxLength={1000}
              placeholder="Describe the issue — e.g. food wasn't as described, donor unreachable, inappropriate behavior..."
              value={reason}
              onChange={e => setReason(e.target.value)}
              required
            />
            <p className="text-[11px] text-gray-500 mt-1 text-right">{reason.length}/1000</p>
          </div>

          <GlowButton type="submit" color="#ef4444" disabled={submitting} className="w-full">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Report'}
          </GlowButton>
        </form>
      </GlowModal>
    </>
  );
}
