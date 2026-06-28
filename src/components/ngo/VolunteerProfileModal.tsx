// @ts-nocheck
'use client';
import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { createClient } from '@/lib/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, Mail, Loader2, Trash2, Camera, X, Save, Package, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowButton from './GlowButton';
import { GLOW_BG, GLOW_COLORS } from './glowTheme';

interface Props {
  volunteerId: string | null;
  onClose: () => void;
  /** Fired after a save, photo update, or delete so the parent can refresh its own data */
  onChange?: () => void;
}

export default function VolunteerProfileModal({ volunteerId, onClose, onChange }: Props) {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [volunteer, setVolunteer] = useState<any>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', vehicle: '', plate_no: '' });
  const [completedCount, setCompletedCount] = useState(0);
  const [avgRating, setAvgRating] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!volunteerId) return;
    setLoading(true);
    supabase.from('volunteers').select('*').eq('id', volunteerId).single().then(({ data, error }) => {
      if (error || !data) {
        toast.error('Could not load volunteer profile');
        onClose();
        return;
      }
      setVolunteer(data);
      setForm({
        name: data.name || '', phone: data.phone || '', email: data.email || '',
        vehicle: data.vehicle || '', plate_no: data.plate_no || '',
      });
      setLoading(false);
    });

    supabase.from('pickups').select('*', { count: 'exact', head: true })
      .eq('volunteer_id', volunteerId).eq('status', 'delivered')
      .then(({ count }) => setCompletedCount(count || 0));

    supabase.from('pickups').select('volunteer_rating').eq('volunteer_id', volunteerId).not('volunteer_rating', 'is', null)
      .then(({ data }) => {
        const ratings = (data || []).map(p => p.volunteer_rating).filter(Boolean) as number[];
        setRatingCount(ratings.length);
        setAvgRating(ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0);
      });
  }, [volunteerId]);

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !volunteer) return;

    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be smaller than 5MB'); return; }

    setUploadingPhoto(true);
    const ext = file.name.split('.').pop();
    const path = `volunteers/${volunteer.id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { cacheControl: '3600', upsert: true });
    if (uploadError) {
      toast.error('Failed to upload photo: ' + uploadError.message);
      setUploadingPhoto(false);
      return;
    }

    const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
    const avatarUrl = urlData.publicUrl;

    const { error: updateError } = await supabase.from('volunteers').update({ avatar_url: avatarUrl }).eq('id', volunteer.id);
    if (updateError) {
      toast.error('Photo uploaded but failed to save: ' + updateError.message);
    } else {
      setVolunteer(v => v ? { ...v, avatar_url: avatarUrl } : v);
      toast.success('Photo updated!');
      onChange?.();
    }
    setUploadingPhoto(false);
  }

  async function saveProfile() {
    if (!volunteer) return;
    setSaving(true);
    const { error } = await supabase.from('volunteers').update({
      name: form.name,
      phone: form.phone || null,
      email: form.email || null,
      vehicle: form.vehicle || null,
      plate_no: form.plate_no || null,
    }).eq('id', volunteer.id);

    if (error) {
      toast.error('Failed to save changes');
    } else {
      toast.success('Profile updated!');
      setVolunteer(v => v ? { ...v, ...form } : v);
      onChange?.();
      onClose();
    }
    setSaving(false);
  }

  async function removeVolunteer() {
    if (!volunteer) return;
    if (!confirm('Remove this volunteer?')) return;
    await supabase.from('volunteers').delete().eq('id', volunteer.id);
    toast.success('Volunteer removed');
    onChange?.();
    onClose();
  }

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {volunteerId && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
            onClick={e => e.stopPropagation()}
            className="text-white rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto"
            style={{ background: GLOW_BG, boxShadow: '0 0 0 1px rgba(99,102,241,0.3), 0 0 60px rgba(99,102,241,0.18)' }}
          >
            {loading || !volunteer ? (
              <div className="p-10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
              </div>
            ) : (
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base text-white">Volunteer Profile</h2>
                  <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Photo */}
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <div className="relative w-14 h-14 rounded-full bg-blue-500/10 border-2 border-white/10 flex items-center justify-center text-xl font-bold text-blue-400 overflow-hidden">
                      {volunteer.avatar_url
                        ? <Image src={volunteer.avatar_url} alt="" fill className="object-cover" />
                        : volunteer.name.charAt(0)}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center shadow-md border-2 border-[#1a1a3d] transition-colors disabled:opacity-60"
                    >
                      {uploadingPhoto ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
                    </button>
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-300">Profile Photo</p>
                    <p className="text-xs text-gray-400">JPG or PNG, up to 5MB</p>
                  </div>
                </div>

                {/* Stats + Rating, side by side */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-2 text-xs">
                    <Package className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                    <span className="text-gray-400 truncate">
                      <strong className="text-white">{completedCount}</strong> done
                    </span>
                    <span className={`ml-auto px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      volunteer.is_available ? 'bg-green-500/15 text-green-400' : 'bg-white/10 text-gray-400'
                    }`}>
                      {volunteer.is_available ? 'Available' : 'Busy'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-amber-500/10 border border-white/10 rounded-xl px-2.5 py-2 text-xs">
                    <Star className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-400" />
                    {ratingCount > 0 ? (
                      <>
                        <span className="text-gray-200 font-semibold">{avgRating.toFixed(1)}</span>
                        <span className="text-gray-400 whitespace-nowrap">({ratingCount})</span>
                      </>
                    ) : (
                      <span className="text-gray-400">No ratings</span>
                    )}
                  </div>
                </div>

                {/* Editable details */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-1">Full Name</label>
                    <input className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400/50" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1 flex items-center gap-1"><Phone className="w-3 h-3" /> Phone</label>
                      <input className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400/50" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1 flex items-center gap-1"><Mail className="w-3 h-3" /> Email</label>
                      <input type="email" className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400/50" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Vehicle</label>
                      <select className="w-full bg-white/5 border border-white/10 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400/50" value={form.vehicle} onChange={e => setForm(p => ({ ...p, vehicle: e.target.value }))}>
                        <option value="" className="bg-[#1a1a3d]">None</option>
                        <option className="bg-[#1a1a3d]">Motorcycle</option><option className="bg-[#1a1a3d]">Car</option><option className="bg-[#1a1a3d]">Van</option><option className="bg-[#1a1a3d]">Truck</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Plate Number</label>
                      <input className="w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2 text-sm uppercase focus:outline-none focus:ring-1 focus:ring-indigo-400/50" value={form.plate_no} onChange={e => setForm(p => ({ ...p, plate_no: e.target.value.toUpperCase() }))} />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={removeVolunteer}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-sm font-medium transition-colors border border-red-500/20"
                  >
                    <Trash2 className="w-4 h-4" /> Remove
                  </button>
                  <GlowButton onClick={saveProfile} disabled={saving} color={GLOW_COLORS.blue} className="flex-1">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {saving ? 'Saving...' : 'Save Changes'}
                  </GlowButton>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
