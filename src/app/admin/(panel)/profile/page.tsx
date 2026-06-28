'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { User, Phone, Mail, AtSign, Camera, Save, Loader2, X, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowCard from '@/components/admin/GlowCard';
import GlowButton from '@/components/admin/GlowButton';
import GlowModal from '@/components/admin/GlowModal';
import { GLOW_COLORS } from '@/components/admin/glowTheme';

interface AdminProfile {
  id: string;
  username: string;
  display_name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
}

export default function AdminProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showPwModal, setShowPwModal] = useState(false);
  const [form, setForm] = useState({ display_name: '', phone: '', email: '' });

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/me');
    const data = await res.json();
    if (res.ok) {
      setAdmin(data.admin);
      setForm({
        display_name: data.admin.display_name || '',
        phone: data.admin.phone || '',
        email: data.admin.email || '',
      });
    }
    setLoading(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!admin) return;
    setSaving(true);
    const res = await fetch(`/api/admin/credentials/${admin.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { toast.error(data.error); return; }
    toast.success('Profile updated');
    router.refresh(); // sidebar reads name/avatar from the server layout
    load();
  }

  async function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be smaller than 5MB'); return; }

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/admin/avatar', { method: 'POST', body: formData });
    const data = await res.json();
    setUploadingAvatar(false);
    if (!res.ok) { toast.error(data.error); return; }
    setAdmin(a => a ? { ...a, avatar_url: data.avatar_url } : a);
    toast.success('✅ Profile photo updated!');
    router.refresh();
  }

  async function removeAvatar() {
    const res = await fetch('/api/admin/avatar', { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error); return; }
    setAdmin(a => a ? { ...a, avatar_url: null } : a);
    toast.success('Profile photo removed');
    router.refresh();
  }

  if (loading || !admin) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="py-20 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-300" /></div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <User className="w-6 h-6" style={{ color: GLOW_COLORS.steel }} /> My Profile
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your own admin account details</p>
      </div>

      <GlowCard className="mb-6">
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            <div className="relative w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center text-white text-2xl font-bold" style={{ background: 'linear-gradient(135deg,#94a3b8,#475569)' }}>
              {admin.avatar_url
                ? <Image src={admin.avatar_url} alt="" fill className="object-cover" />
                : (admin.display_name || admin.username).charAt(0).toUpperCase()}
            </div>
            {uploadingAvatar && (
              <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              </div>
            )}
          </div>
          <div className="flex-1">
            <p className="font-semibold text-gray-900">{admin.display_name || admin.username}</p>
            <p className="text-xs text-gray-400 mb-3">{admin.username}</p>
            <div className="flex gap-2">
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarSelect} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors flex items-center gap-1"
              >
                <Camera className="w-3 h-3" /> {admin.avatar_url ? 'Change Photo' : 'Upload Photo'}
              </button>
              {admin.avatar_url && (
                <button
                  type="button"
                  onClick={removeAvatar}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </GlowCard>

      <GlowCard>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Full Name
            </label>
            <input className="input-base" placeholder="Your name" value={form.display_name} onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> Phone Number
            </label>
            <input className="input-base" placeholder="+60 12-345 6789" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> Contact Email
            </label>
            <input type="email" className="input-base" placeholder="you@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5 flex items-center gap-1.5">
              <AtSign className="w-3.5 h-3.5" /> Login Username
            </label>
            <input className="input-base bg-gray-50 text-gray-400" value={admin.username} disabled />
            <p className="text-xs text-gray-400 mt-1">This is what you sign in with — contact another admin to change it.</p>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <GlowButton type="submit" color={GLOW_COLORS.steel} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Changes</>}
            </GlowButton>
            <GlowButton type="button" color={GLOW_COLORS.steel} variant="outline" onClick={() => setShowPwModal(true)}>
              <KeyRound className="w-4 h-4" /> Change Password
            </GlowButton>
          </div>
        </form>
      </GlowCard>

      <ChangeOwnPasswordModal adminId={admin.id} open={showPwModal} onClose={() => setShowPwModal(false)} />
    </div>
  );
}

function ChangeOwnPasswordModal({ adminId, open, onClose }: { adminId: string; open: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch(`/api/admin/credentials/${adminId}`, {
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
    <GlowModal open={open} onClose={onClose} title="Change Password" icon={<KeyRound className="w-5 h-5" style={{ color: GLOW_COLORS.steel }} />}>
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
