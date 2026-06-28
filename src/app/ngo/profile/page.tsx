// @ts-nocheck
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { motion } from 'framer-motion';
import { Building2, User, Phone, MapPin, FileText, Save, Shield, CheckCircle, Star, Camera, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowCard from '@/components/ngo/GlowCard';
import GlowButton from '@/components/ngo/GlowButton';
import { GLOW_COLORS, GLOW_RING } from '@/components/ngo/glowTheme';

const darkInput = 'w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-150';

interface NGOProfile {
  full_name: string;
  phone: string;
  avatar_url: string;
  org_name: string;
  registration_no: string;
  contact_person: string;
  address: string;
  coverage_radius: number;
  capacity_kg: number;
  is_verified: boolean;
}

export default function NGOProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [ngoId, setNgoId] = useState<string | null>(null);
  const [form, setForm] = useState<NGOProfile>({
    full_name: '', phone: '', avatar_url: '', org_name: '', registration_no: '',
    contact_person: '', address: '', coverage_radius: 10, capacity_kg: 100, is_verified: false
  });
  const [stats, setStats] = useState({ pickups: 0, delivered: 0, kg: 0 });
  const [ngoRating, setNgoRating] = useState({ avg: 0, volunteerCount: 0 });

  useEffect(() => { fetchProfile(); }, []);

  async function fetchProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: profile }, { data: ngo }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('ngos').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle(),
    ]);

    if (profile) setForm(f => ({ ...f, full_name: profile.full_name || '', phone: profile.phone || '', avatar_url: profile.avatar_url || '' }));
    if (ngo) {
      setNgoId(ngo.id);
      setForm(f => ({
        ...f,
        org_name: ngo.org_name || '',
        registration_no: ngo.registration_no || '',
        contact_person: ngo.contact_person || '',
        address: ngo.address || '',
        coverage_radius: ngo.coverage_radius || 10,
        capacity_kg: ngo.capacity_kg || 100,
        is_verified: ngo.is_verified || false,
      }));

      const { data: pickups } = await supabase
        .from('pickups').select('status, donations(quantity_kg)').eq('ngo_id', ngo.id);
      if (pickups) {
        const delivered = pickups.filter(p => p.status === 'delivered');
        setStats({
          pickups: pickups.length,
          delivered: delivered.length,
          kg: delivered.reduce((sum, p) => sum + ((p.donations as any)?.quantity_kg || 0), 0),
        });
      }

      // NGO rating = average of each volunteer's own average rating (combining all volunteers equally)
      const { data: ratedPickups } = await supabase
        .from('pickups')
        .select('volunteer_id, volunteer_rating')
        .eq('ngo_id', ngo.id)
        .not('volunteer_id', 'is', null)
        .not('volunteer_rating', 'is', null);

      if (ratedPickups && ratedPickups.length > 0) {
        const byVolunteer: Record<string, number[]> = {};
        ratedPickups.forEach(p => {
          if (!byVolunteer[p.volunteer_id]) byVolunteer[p.volunteer_id] = [];
          byVolunteer[p.volunteer_id].push(p.volunteer_rating);
        });
        const volunteerAverages = Object.values(byVolunteer).map(
          ratings => ratings.reduce((a, b) => a + b, 0) / ratings.length
        );
        const overall = volunteerAverages.reduce((a, b) => a + b, 0) / volunteerAverages.length;
        setNgoRating({ avg: overall, volunteerCount: volunteerAverages.length });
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
      toast.success('Profile photo updated!');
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

    await Promise.all([
      supabase.from('profiles').update({ full_name: form.full_name, phone: form.phone }).eq('id', user.id),
      ngoId && supabase.from('ngos').update({
        org_name: form.org_name,
        registration_no: form.registration_no,
        contact_person: form.contact_person,
        address: form.address,
        coverage_radius: form.coverage_radius,
        capacity_kg: form.capacity_kg,
      }).eq('id', ngoId),
    ]);
    toast.success('Profile updated!');
    router.refresh();
    setSaving(false);
  }

  const set = (key: keyof NGOProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [key]: key === 'coverage_radius' || key === 'capacity_kg' ? Number(e.target.value) : e.target.value }));

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-white">NGO Profile</h1>

      {/* Hero */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-6 text-white"
        style={{ background: 'linear-gradient(135deg, #1e40af 0%, #0c1e4a 100%)', boxShadow: GLOW_RING }}>
        <div className="flex items-start gap-5">
          <div className="relative w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-2xl font-bold overflow-hidden shrink-0">
            {form.avatar_url
              ? <Image src={form.avatar_url} alt="Profile" fill className="object-cover" />
              : (form.org_name?.[0]?.toUpperCase() || 'N')}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-semibold">{form.org_name || 'Your NGO'}</h2>
              {form.is_verified && (
                <span className="flex items-center gap-1 px-2 py-0.5 bg-white/20 rounded-full text-xs">
                  <CheckCircle className="w-3 h-3" /> Verified
                </span>
              )}
            </div>
            <p className="text-blue-100 text-sm">{form.address}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            {[
              { label: 'Pickups', value: stats.pickups },
              { label: 'Delivered', value: stats.delivered },
              { label: 'kg Saved', value: `${stats.kg.toFixed(0)}` },
              {
                label: ngoRating.volunteerCount > 0 ? `Rating (${ngoRating.volunteerCount} volunteer${ngoRating.volunteerCount === 1 ? '' : 's'})` : 'Rating',
                value: ngoRating.volunteerCount > 0
                  ? <span className="flex items-center justify-center gap-1">{ngoRating.avg.toFixed(1)}<Star className="w-4 h-4 fill-yellow-300 text-yellow-300" /></span>
                  : 'N/A',
              },
            ].map(s => (
              <div key={s.label}>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-blue-100 text-xs">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {!form.is_verified && (
          <div className="mt-4 flex items-center gap-2 p-3 bg-white/10 rounded-xl text-sm">
            <Shield className="w-4 h-4 flex-shrink-0" />
            Your account is pending admin verification. You can still use all features.
          </div>
        )}
      </motion.div>

      {/* Personal Info */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <GlowCard className="space-y-5">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-blue-400" /> Personal Information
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
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-md border-2 border-[#0c0c1d] transition-colors disabled:opacity-60"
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
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 disabled:opacity-60"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Full Name</label>
              <input value={form.full_name} onChange={set('full_name')} className={darkInput} placeholder="Your name" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Phone</label>
              <input value={form.phone} onChange={set('phone')} className={darkInput} placeholder="+60 12 345 6789" />
            </div>
          </div>
        </GlowCard>
      </motion.div>

      {/* NGO Info */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <GlowCard>
          <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400" /> Organisation Details
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Organisation Name</label>
              <input value={form.org_name} onChange={set('org_name')} className={darkInput} placeholder="NGO name" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Registration No.</label>
              <input value={form.registration_no} onChange={set('registration_no')} className={darkInput} placeholder="ROC/ROS number" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Contact Person</label>
              <input value={form.contact_person} onChange={set('contact_person')} className={darkInput} placeholder="Contact name" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Address</label>
              <input value={form.address} onChange={set('address')} className={darkInput} placeholder="NGO address" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Coverage Radius (km)</label>
              <input type="number" value={form.coverage_radius} onChange={set('coverage_radius')}
                min={1} max={50} className={darkInput} />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Capacity (kg/day)</label>
              <input type="number" value={form.capacity_kg} onChange={set('capacity_kg')}
                min={10} max={5000} className={darkInput} />
            </div>
          </div>
        </GlowCard>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <GlowButton onClick={saveProfile} disabled={saving} color={GLOW_COLORS.blue}>
          {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </GlowButton>
      </motion.div>
    </div>
  );
}
