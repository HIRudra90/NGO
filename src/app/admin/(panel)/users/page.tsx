'use client';
import { useState, useEffect } from 'react';
import { Search, UserCheck, UserX, Loader2, Shield } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'donor' | 'ngo' | 'admin'>('all');
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => { loadUsers(); }, []);

  async function loadUsers() {
    setLoading(true);
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    if (res.ok) setUsers(data.users);
    setLoading(false);
  }

  async function toggleActive(id: string, current: boolean) {
    setProcessing(id);
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !current }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error);
    else {
      setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: !current } : u));
      toast.success(current ? 'User deactivated' : 'User activated');
    }
    setProcessing(null);
  }

  const filtered = users.filter(u => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchSearch = !search || u.full_name?.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Users</h1>
        <p className="text-sm text-gray-500 mt-0.5">{users.length} total accounts</p>
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input className="input-base pl-9 py-2 text-sm" placeholder="Search by name..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-2">
          {(['all', 'donor', 'ngo', 'admin'] as const).map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                roleFilter === r ? 'bg-slate-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <GlowCard className="p-0 overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 px-5 py-3 border-b border-gray-200/60 bg-white/40 text-xs font-semibold text-gray-500 uppercase tracking-wide">
          <div>User</div>
          <div>Role</div>
          <div>Status</div>
          <div>Joined</div>
          <div>Action</div>
        </div>
        {loading ? (
          <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
        ) : (
          <div className="divide-y divide-gray-200/60">
            {filtered.map(u => (
              <div key={u.id} className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 px-5 py-3.5 items-center hover:bg-white/40 transition-colors">
                <div>
                  <div className="font-semibold text-sm text-gray-900">{u.full_name || 'Unknown'}</div>
                  {u.phone && <div className="text-xs text-gray-400">{u.phone}</div>}
                </div>
                <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                  u.role === 'admin' ? 'bg-slate-200 text-slate-700' :
                  u.role === 'ngo' ? 'bg-blue-50 text-blue-700' : 'bg-green-50 text-green-700'
                }`}>
                  {u.role === 'admin' && <Shield className="w-3 h-3 mr-1" />}
                  {u.role}
                </span>
                <span className={`inline-flex text-xs font-medium px-2 py-1 rounded-full ${
                  u.is_active ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'
                }`}>
                  {u.is_active ? 'Active' : 'Inactive'}
                </span>
                <span className="text-xs text-gray-400">{format(new Date(u.created_at), 'MMM d, yyyy')}</span>
                {u.role !== 'admin' && (
                  <button
                    onClick={() => toggleActive(u.id, u.is_active)}
                    disabled={processing === u.id}
                    className={`flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                      u.is_active ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-green-50 text-green-700 hover:bg-green-100'
                    }`}
                  >
                    {processing === u.id ? <Loader2 className="w-3 h-3 animate-spin" /> : u.is_active ? <><UserX className="w-3 h-3" /> Deactivate</> : <><UserCheck className="w-3 h-3" /> Activate</>}
                  </button>
                )}
                {u.role === 'admin' && <span className="text-xs text-gray-300">—</span>}
              </div>
            ))}
          </div>
        )}
      </GlowCard>
    </div>
  );
}
