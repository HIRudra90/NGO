'use client';
import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Activity, ShieldCheck, UserPlus, Building2, KeyRound, LogIn, LogOut, Trash2, Ban, CheckCircle2, Loader2, Flag } from 'lucide-react';
import GlowCard from '@/components/admin/GlowCard';
import GlowButton from '@/components/admin/GlowButton';
import { GLOW_COLORS } from '@/components/admin/glowTheme';

interface LogRow {
  id: string;
  admin_id: string | null;
  admin_username: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  detail: string | null;
  is_read: boolean;
  created_at: string;
}

const ACTION_ICON: Record<string, React.ElementType> = {
  login: LogIn,
  logout: LogOut,
  create_admin: UserPlus,
  update_admin: UserPlus,
  delete_admin: Trash2,
  change_password: KeyRound,
  verify_ngo: ShieldCheck,
  revoke_ngo: Ban,
  cancel_donation: Trash2,
  activate_user: CheckCircle2,
  deactivate_user: Ban,
  update_flag: ShieldCheck,
  flag_created: Flag,
  donor_signup: UserPlus,
  ngo_signup: Building2,
};

export default function AdminActivityPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'system' | 'admin'>('all');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/logs');
    const data = await res.json();
    if (res.ok) setLogs(data.logs);
    setLoading(false);
  }

  async function markAllRead() {
    await fetch('/api/admin/logs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mark_all_read: true }),
    });
    load();
  }

  const filtered = logs.filter(l => {
    if (filter === 'system') return l.admin_id === null;
    if (filter === 'admin') return l.admin_id !== null;
    return true;
  });

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="w-6 h-6" style={{ color: GLOW_COLORS.steel }} /> Activity Log
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Every admin action, plus new donor/NGO signups</p>
        </div>
        <GlowButton color={GLOW_COLORS.steel} variant="outline" onClick={markAllRead}>
          Mark all read
        </GlowButton>
      </div>

      <div className="flex gap-2 mb-6">
        {(['all', 'system', 'admin'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              filter === f ? 'bg-slate-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f === 'all' ? 'All' : f === 'system' ? 'Donor / NGO Events' : 'Admin Actions'}
          </button>
        ))}
      </div>

      <GlowCard className="p-0 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-sm">No activity yet</div>
        ) : (
          <div className="divide-y divide-gray-200/60">
            {filtered.map(log => {
              const Icon = ACTION_ICON[log.action] || Activity;
              const isSystem = log.admin_id === null;
              return (
                <div key={log.id} className={`flex items-start gap-3 px-5 py-3.5 ${!log.is_read ? 'bg-slate-50/60' : ''}`}>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{ background: isSystem ? 'rgba(59,130,246,0.12)' : 'rgba(71,85,105,0.12)' }}
                  >
                    <Icon className="w-4 h-4" style={{ color: isSystem ? GLOW_COLORS.blue : GLOW_COLORS.steel }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">
                      {log.detail || log.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {isSystem ? 'System' : log.admin_username} · {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlowCard>
    </div>
  );
}
