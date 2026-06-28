// @ts-nocheck
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { motion } from 'framer-motion';
import { User, Building2, Phone, MapPin, Star, Save, Camera, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowCard from '@/components/donor/GlowCard';
import GlowButton from '@/components/donor/GlowButton';
import { GLOW_COLORS, GLOW_RING } from '@/components/donor/glowTheme';

const darkInput = 'w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-150';

interface ProfileData {
  full_name: string;
  phone: string;
  avatar_url: string;
  org_name: string;
  org_type: string;
  address: string;
}

const ORG_TYPES = ['restaurant', 'hotel', 'cafe', 'supermarket', 'household', 'event', 'other'];

export default function DonorProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [donorId, setDonorId] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileData>({
    full_name: '', phone: '', avatar_url: '', org_name: '', org_type: 'restaurant', address: ''
  });
  const [stats, setStats] = useState({ total: 0, completed: 0, kg: 0, avgRating: 0, ratingCount: 0 });

  useEffect(() => { fetchProfile(); }, []);

  async function fetchProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: profile }, { data: donor }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('donors').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle(),
    ]);

    if (profile) {
      setForm(f => ({ ...f, full_name: profile.full_name || '', phone: profile.phone || '', avatar_url: profile.avatar_url || '' }));
    }
    if (donor) {
      setDonorId(donor.id);
      setForm(f => ({ ...f, org_name: donor.org_name || '', org_type: donor.org_type || 'restaurant', address: donor.address || '' }));

      const { data: donations } = await supabase
        .from('donations')
        .select('status, quantity_kg, pickups(food_rating)')
        .eq('donor_id', donor.id);

      if (donations) {
        const completed = donations.filter(d => d.status === 'completed');
        // Donor rating = the food rating NGOs leave once a pickup is delivered.
        const ratings = donations.flatMap(d => (d.pickups || []).map(p => p.food_rating).filter(Boolean)) as number[];
        setStats({
          total: donations.length,
          completed: completed.length,
          kg: completed.reduce((sum, d) => sum + d.quantity_kg, 0),
          avgRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0,
          ratingCount: ratings.length,
        });
      }
    }
    setLoading(false);
  }

  async function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5MB');
      return;
    }

    setUploadingAvatar(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setUploadingAvatar(false); return; }

    const ext = file.name.split('.').pop();
    const path = `${user.id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { cacheControl: '3600', upsert: true });

    if (uploadError) {
      toast.error('Failed to upload photo: ' + uploadError.message);
      setUploadingAvatar(false);
      return;
    }

    const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
    const avatarUrl = urlData.publicUrl;

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrl })
      .eq('id', user.id);

    if (updateError) {
      toast.error('Photo uploaded but failed to save: ' + updateError.message);
    } else {
      setForm(f => ({ ...f, avatar_url: avatarUrl }));
      toast.success('✅ Profile photo updated!');
      router.refresh(); // the sidebar reads avatar_url from the server layout, which won't re-fetch on its own
    }
    setUploadingAvatar(false);
  }

  async function removeAvatar() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id);
    if (error) {
      toast.error('Failed to remove photo');
    } else {
      setForm(f => ({ ...f, avatar_url: '' }));
      toast.success('Profile photo removed');
      router.refresh();
    }
  }

  async function saveProfile() {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, donorRes] = await Promise.all([
      supabase.from('profiles').update({ full_name: form.full_name, phone: form.phone }).eq('id', user.id),
      donorId ? supabase.from('donors').update({ org_name: form.org_name, org_type: form.org_type, address: form.address }).eq('id', donorId) : Promise.resolve({ error: null }),
    ]);

    if (profileRes.error || donorRes.error) {
      toast.error('Failed to save profile');
    } else {
      toast.success('Profile updated!');
      router.refresh();
    }
    setSaving(false);
  }

  const set = (key: keyof ProfileData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-white">My Profile</h1>

      {/* Avatar + Stats */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-6 text-white"
        style={{ background: 'linear-gradient(135deg, #435146, #1B2922)', boxShadow: GLOW_RING }}>
        <div className="flex items-center gap-5">
          <div className="relative">
            <div className="relative w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold overflow-hidden">
              {form.avatar_url
                ? <Image src={form.avatar_url} alt="Profile" fill className="object-cover" />
                : (form.full_name?.[0]?.toUpperCase() || '?')}
            </div>
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{form.full_name || 'Your Name'}</h2>
            <p className="text-gray-300 text-sm">{form.org_name}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-gray-300 text-xs">Donations</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.completed}</p>
              <p className="text-gray-300 text-xs">Completed</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.kg.toFixed(0)}</p>
              <p className="text-gray-300 text-xs">kg Rescued</p>
            </div>
            <div>
              <p className="text-2xl font-bold flex items-center justify-center gap-1">
                {stats.ratingCount > 0 ? stats.avgRating.toFixed(1) : 'N/A'}
                {stats.ratingCount > 0 && <Star className="w-4 h-4 fill-yellow-300 text-yellow-300" />}
              </p>
              <p className="text-gray-300 text-xs">
                Rating {stats.ratingCount > 0 ? `(${stats.ratingCount})` : ''}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Reviews received from NGOs — the food rating is your donor rating */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <GlowCard>
          <h2 className="font-semibold text-white flex items-center gap-2 mb-4">
            <Star className="w-4 h-4 text-amber-500" /> Food Rating (= Your Donor Rating)
          </h2>
          {stats.ratingCount > 0 ? (
            <div className="flex items-center gap-4">
              <div className="text-3xl font-bold text-white">{stats.avgRating.toFixed(1)}</div>
              <div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star key={n} className={`w-5 h-5 ${n <= Math.round(stats.avgRating) ? 'fill-amber-400 text-amber-400' : 'text-gray-600'}`} />
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Based on {stats.ratingCount} review{stats.ratingCount === 1 ? '' : 's'} from NGOs
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <Star className="w-8 h-8 text-gray-600 shrink-0" />
              <p>No reviews yet — NGOs rate your food once a pickup is delivered, which becomes your donor rating.</p>
            </div>
          )}
        </GlowCard>
      </motion.div>

      {/* Form */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <GlowCard className="space-y-5">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-green-400" /> Personal Information
          </h2>

          {/* Profile Picture */}
          <div className="flex items-center gap-4 pb-5 border-b border-white/10">
            <div className="relative shrink-0">
              <div className="relative w-20 h-20 rounded-full bg-white/10 border-2 border-white/20 flex items-center justify-center text-2xl font-bold text-gray-400 overflow-hidden">
                {form.avatar_url
                  ? <Image src={form.avatar_url} alt="Profile" fill className="object-cover" />
                  : (form.full_name?.[0]?.toUpperCase() || <User className="w-8 h-8" />)}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center shadow-md border-2 border-[#1B2922] transition-colors disabled:opacity-60"
                title="Change photo"
              >
                {uploadingAvatar
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Camera className="w-4 h-4" />}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarSelect}
              />
            </div>

            <div className="flex-1">
              <p className="text-sm font-medium text-gray-300 mb-1">Profile Picture</p>
              <p className="text-xs text-gray-500 mb-2">JPG or PNG, up to 5MB</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="text-xs font-semibold text-green-400 hover:text-green-300 disabled:opacity-60"
                >
                  {uploadingAvatar ? 'Uploading…' : form.avatar_url ? 'Change Photo' : 'Upload Photo'}
                </button>
                {form.avatar_url && (
                  <>
                    <span className="text-gray-600">·</span>
                    <button
                      type="button"
                      onClick={removeAvatar}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 flex items-center gap-0.5"
                    >
                      <X className="w-3 h-3" /> Remove
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Full Name</label>
              <input value={form.full_name} onChange={set('full_name')}
                className={darkInput} placeholder="Your full name" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Phone Number</label>
              <input value={form.phone} onChange={set('phone')}
                className={darkInput} placeholder="+60 12 345 6789" />
            </div>
          </div>
        </GlowCard>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <GlowCard className="space-y-5">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-green-400" /> Organisation Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Organisation Name</label>
              <input value={form.org_name} onChange={set('org_name')}
                className={darkInput} placeholder="Restaurant / Company name" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Organisation Type</label>
              <select value={form.org_type} onChange={set('org_type')} className={`${darkInput} capitalize`}>
                {ORG_TYPES.map(t => <option key={t} value={t} className="capitalize bg-[#1C1C1C] text-white">{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Address</label>
              <input value={form.address} onChange={set('address')}
                className={darkInput} placeholder="Business address" />
            </div>
          </div>
        </GlowCard>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <GlowButton onClick={saveProfile} disabled={saving} color={GLOW_COLORS.indigo}>
          {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </GlowButton>
      </motion.div>
    </div>
  );
}
