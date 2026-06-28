// @ts-nocheck
'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { Volunteer } from '@/types/database';
import { motion } from 'framer-motion';
import { UserPlus, Phone, Car, CheckCircle, XCircle, Loader2, Trash2 } from 'lucide-react';
import VolunteerProfileModal from '@/components/ngo/VolunteerProfileModal';
import toast from 'react-hot-toast';
import GlowCard from '@/components/ngo/GlowCard';
import GlowButton from '@/components/ngo/GlowButton';
import GlowBadge from '@/components/ngo/GlowBadge';
import { GLOW_COLORS } from '@/components/ngo/glowTheme';

const inputCls = 'w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2 outline-none focus:border-white/30 transition-colors';

export default function VolunteersPage() {
  const supabase = createClient();
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [ngoId, setNgoId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', vehicle: '', plate_no: '' });
  const [profileVolunteerId, setProfileVolunteerId] = useState<string | null>(null);

  useEffect(() => { loadVolunteers(); }, []);

  async function loadVolunteers() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: ngo } = await supabase.from('ngos').select('id').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    setNgoId(ngo?.id || null);

    const { data } = await supabase.from('volunteers').select('*').eq('ngo_id', ngo?.id || '').order('created_at', { ascending: false });
    setVolunteers(data || []);
    setLoading(false);
  }

  async function addVolunteer(e: React.FormEvent) {
    e.preventDefault();
    if (!ngoId) return;
    setSaving(true);

    const { error } = await supabase.from('volunteers').insert({
      ngo_id: ngoId,
      name: form.name,
      phone: form.phone || null,
      email: form.email || null,
      vehicle: form.vehicle || null,
      plate_no: form.plate_no || null,
    });

    if (error) {
      toast.error('Failed to add volunteer');
    } else {
      toast.success('Volunteer added!');
      setForm({ name: '', phone: '', email: '', vehicle: '', plate_no: '' });
      setShowForm(false);
      loadVolunteers();
    }
    setSaving(false);
  }

  async function toggleAvailability(id: string, current: boolean) {
    await supabase.from('volunteers').update({ is_available: !current }).eq('id', id);
    setVolunteers(prev => prev.map(v => v.id === id ? { ...v, is_available: !current } : v));
    toast.success(`Marked as ${!current ? 'available' : 'unavailable'}`);
  }

  async function deleteVolunteer(id: string) {
    if (!confirm('Remove this volunteer?')) return;
    await supabase.from('volunteers').delete().eq('id', id);
    setVolunteers(prev => prev.filter(v => v.id !== id));
    toast.success('Volunteer removed');
  }

  const available = volunteers.filter(v => v.is_available).length;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Volunteers</h1>
          <p className="text-sm text-gray-400 mt-0.5">{available} available · {volunteers.length} total</p>
        </div>
        <GlowButton onClick={() => setShowForm(!showForm)} color={GLOW_COLORS.indigo}>
          <UserPlus className="w-4 h-4" />
          Add Volunteer
        </GlowButton>
      </div>

      {showForm && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <GlowCard>
            <h2 className="font-semibold text-white mb-4">New Volunteer</h2>
            <form onSubmit={addVolunteer} className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Full Name *</label>
                <input className={inputCls} placeholder="Ahmad bin Hassan" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Phone</label>
                <input className={inputCls} placeholder="+60 12-345 6789" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Email</label>
                <input type="email" className={inputCls} placeholder="volunteer@example.com" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Vehicle Type</label>
                <select className={inputCls} value={form.vehicle} onChange={e => setForm(p => ({ ...p, vehicle: e.target.value }))}>
                  <option value="" className="bg-[#11102b]">None</option>
                  <option className="bg-[#11102b]">Motorcycle</option><option className="bg-[#11102b]">Car</option><option className="bg-[#11102b]">Van</option><option className="bg-[#11102b]">Truck</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Plate Number</label>
                <input className={`${inputCls} uppercase`} placeholder="WXY 1234" value={form.plate_no} onChange={e => setForm(p => ({ ...p, plate_no: e.target.value.toUpperCase() }))} />
              </div>
              <p className="col-span-2 text-xs text-gray-500">You can add a profile photo after creating the volunteer — click their card in the list below.</p>
              <div className="flex gap-3 col-span-2">
                <GlowButton type="button" onClick={() => setShowForm(false)} variant="outline" color={GLOW_COLORS.indigo} className="flex-1">Cancel</GlowButton>
                <GlowButton type="submit" disabled={saving} color={GLOW_COLORS.indigo} className="flex-1">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add'}
                </GlowButton>
              </div>
            </form>
          </GlowCard>
        </motion.div>
      )}

      <GlowCard className="p-0 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" /></div>
        ) : volunteers.length === 0 ? (
          <div className="py-16 text-center text-gray-400 text-sm">
            <UserPlus className="w-8 h-8 mx-auto mb-2 opacity-30" />
            No volunteers yet
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {volunteers.map(v => (
              <div key={v.id} className="flex items-center gap-4 px-5 py-4 hover:bg-white/5 transition-colors">
                <button onClick={() => setProfileVolunteerId(v.id)} className="flex items-center gap-4 flex-1 min-w-0 text-left">
                  <div className="relative w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400 font-bold text-sm shrink-0 overflow-hidden">
                    {v.avatar_url
                      ? <Image src={v.avatar_url} alt="" fill className="object-cover" />
                      : v.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-white">{v.name}</div>
                    <div className="flex items-center gap-3 mt-0.5">
                      {v.phone && <span className="text-xs text-gray-400 flex items-center gap-1"><Phone className="w-3 h-3" />{v.phone}</span>}
                      {v.vehicle && <span className="text-xs text-gray-400 flex items-center gap-1"><Car className="w-3 h-3" />{v.vehicle} {v.plate_no && `(${v.plate_no})`}</span>}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleAvailability(v.id, v.is_available)}>
                    <GlowBadge color={v.is_available ? GLOW_COLORS.green : GLOW_COLORS.red} className="flex items-center gap-1.5 px-3 py-1.5 cursor-pointer hover:brightness-110 transition-all">
                      {v.is_available ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {v.is_available ? 'Available' : 'Busy'}
                    </GlowBadge>
                  </button>
                  <button onClick={() => deleteVolunteer(v.id)} className="text-gray-500 hover:text-red-400 transition-colors p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlowCard>

      <VolunteerProfileModal
        volunteerId={profileVolunteerId}
        onClose={() => setProfileVolunteerId(null)}
        onChange={loadVolunteers}
      />
    </div>
  );
}
