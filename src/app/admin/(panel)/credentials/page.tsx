'use client';
import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ShieldCheck, Plus, KeyRound, Trash2, Loader2, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';
import GlowButton from '@/components/admin/GlowButton';
import GlowModal from '@/components/admin/GlowModal';
import GlowBadge from '@/components/admin/GlowBadge';
import { GLOW_COLORS } from '@/components/admin/glowTheme';

interface AdminRow {
  id: string;
  username: string;
  display_name: string | null;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export default function AdminCredentialsPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [pwTarget, setPwTarget] = useState<AdminRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/credentials');
    const data = await res.json();
    if (res.ok) setAdmins(data.admins);
    setLoading(false);
  }

  async function toggleActive(admin: AdminRow) {
    setBusy(admin.id);
    const res = await fetch(`/api/admin/credentials/${admin.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !admin.is_active }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error);
    else { toast.success(admin.is_active ? 'Account deactivated' : 'Account activated'); load(); }
    setBusy(null);
  }

  async function remove(admin: AdminRow) {
    if (!confirm(`Remove admin account "${admin.username}"? This can't be undone.`)) return;
    setBusy(admin.id);
    const res = await fetch(`/api/admin/credentials/${admin.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) toast.error(data.error);
    else { toast.success('Admin account removed'); load(); }
    setBusy(null);
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <UserCog className="w-6 h-6" style={{ color: GLOW_COLORS.steel }} /> Admin Accounts
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage who can sign in to this panel</p>
        </div>
        <GlowButton color={GLOW_COLORS.steel} onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4" /> Add Admin
        </GlowButton>
      </div>

      <GlowCard>
        {loading ? (
          <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
        ) : (
          <div className="divide-y divide-gray-200/60">
            {admins.map(a => (
              <div key={a.id} className="flex items-center gap-4 py-3.5">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg,#94a3b8,#475569)' }}>
                  <ShieldCheck className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-gray-900 truncate">
                    {a.username}
                    {a.display_name && <span className="text-gray-400 font-normal"> · {a.display_name}</span>}
                  </div>
                  <div className="text-xs text-gray-400">
                    Joined {format(new Date(a.created_at), 'MMM d, yyyy')}
                    {a.last_login_at && ` · Last login ${format(new Date(a.last_login_at), 'MMM d, yyyy h:mm a')}`}
                  </div>
                </div>
                <GlowBadge color={a.is_active ? GLOW_COLORS.green : '#9ca3af'}>{a.is_active ? 'Active' : 'Inactive'}</GlowBadge>
                <button
                  onClick={() => setPwTarget(a)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" /> Password
                </button>
                <button
                  onClick={() => toggleActive(a)}
                  disabled={busy === a.id}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${a.is_active ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-green-50 text-green-700 hover:bg-green-100'}`}
                >
                  {busy === a.id ? <Loader2 className="w-3 h-3 animate-spin" /> : a.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => remove(a)}
                  disabled={busy === a.id}
                  className="text-red-500 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </GlowCard>

      <CreateAdminModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={load} />
      <ChangePasswordModal admin={pwTarget} onClose={() => setPwTarget(null)} />
    </div>
  );
}

function CreateAdminModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/admin/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, display_name: displayName }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { toast.error(data.error); return; }
    toast.success(`Admin "${data.admin.username}" created`);
    setUsername(''); setDisplayName(''); setPassword('');
    onCreated();
    onClose();
  }

  return (
    <GlowModal open={open} onClose={onClose} title="Add Admin Account" icon={<ShieldCheck className="w-5 h-5" style={{ color: GLOW_COLORS.steel }} />}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Username</label>
          <input className="input-base" value={username} onChange={e => setUsername(e.target.value)} required />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Display Name (optional)</label>
          <input className="input-base" value={displayName} onChange={e => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Password</label>
          <input type="password" className="input-base" value={password} onChange={e => setPassword(e.target.value)} minLength={4} required />
        </div>
        <GlowButton type="submit" color={GLOW_COLORS.steel} disabled={loading} className="w-full">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Admin Account'}
        </GlowButton>
      </form>
    </GlowModal>
  );
}

function ChangePasswordModal({ admin, onClose }: { admin: AdminRow | null; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!admin) return;
    setLoading(true);
    const res = await fetch(`/api/admin/credentials/${admin.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { toast.error(data.error); return; }
    toast.success('Password updated');
    setPassword('');
    onClose();
  }

  return (
    <GlowModal open={!!admin} onClose={onClose} title={`Change Password — ${admin?.username ?? ''}`} icon={<KeyRound className="w-5 h-5" style={{ color: GLOW_COLORS.steel }} />}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">New Password</label>
          <input type="password" className="input-base" value={password} onChange={e => setPassword(e.target.value)} minLength={4} required autoFocus />
        </div>
        <GlowButton type="submit" color={GLOW_COLORS.steel} disabled={loading} className="w-full">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Password'}
        </GlowButton>
      </form>
    </GlowModal>
  );
}
