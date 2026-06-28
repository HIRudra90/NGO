// @ts-nocheck
'use client';
import { useState, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { Upload, MapPin, Clock, Package, Loader2, X, ChevronLeft, Building2, CheckCircle, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { notifyNgosOfNewDonation } from '@/lib/notify';
import toast from 'react-hot-toast';
import Link from 'next/link';
import GlowCard from '@/components/donor/GlowCard';
import GlowButton from '@/components/donor/GlowButton';
import { GLOW_COLORS } from '@/components/donor/glowTheme';

const LocationPicker = dynamic(() => import('@/components/map/LocationPicker'), { ssr: false });
const LiveMap = dynamic(() => import('@/components/map/LiveMap'), { ssr: false });

const categories = ['cooked','raw','bakery','vegetables','fruits','dairy','canned','mixed','other'];

const STEPS = ['Food Details', 'Location & Time', 'Choose NGO', 'Photos'];

const inputClass = 'w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3 py-2.5 focus:border-green-400 focus:outline-none transition-colors';

function NewDonationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedNgoId = searchParams.get('ngoId');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState<File[]>([]);

  const getLocalDateTimeString = (date: Date) => {
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  };

  const [location, setLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [form, setForm] = useState({
    food_name: '',
    category: 'cooked',
    quantity_kg: '',
    quantity_pax: '',
    description: '',
    pickup_from: getLocalDateTimeString(new Date()),
    expires_at: getLocalDateTimeString(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  });

  // NGO selection state
  const [ngos, setNgos] = useState<any[]>([]);
  const [ngosLoading, setNgosLoading] = useState(true);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(preselectedNgoId || null); // null = all NGOs

  const update = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleNgoMapClick = useCallback((ngo: any) => setSelectedNgoId(ngo.id), []);

  // Load NGOs once on mount (needed early so a ?ngoId= deep link can resolve the NGO's name)
  useEffect(() => {
    setNgosLoading(true);
    const supabase = createClient();
    supabase
      .from('ngos')
      .select('id, org_name, address, lat, lng, coverage_radius, capacity_kg, is_verified, contact_person')
      .order('org_name')
      .then(({ data }) => {
        setNgos(data || []);
        setNgosLoading(false);

        if (preselectedNgoId) {
          const match = data?.find(n => n.id === preselectedNgoId);
          if (match) {
            setSelectedNgoId(match.id);
            toast.success(`📬 This donation will go directly to ${match.org_name}`);
          } else {
            toast.error('Selected NGO could not be found — defaulting to All NGOs');
            setSelectedNgoId(null);
          }
        }
      });
  }, []);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setPhotos(prev => [...prev, ...acceptedFiles].slice(0, 5));
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/*': [] }, maxSize: 5 * 1024 * 1024,
  });

  async function handleSubmit() {
    if (!location) { toast.error('Please select a pickup location'); return; }
    if (!form.food_name || !form.quantity_kg || !form.expires_at) {
      toast.error('Please fill all required fields'); return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error('Not authenticated'); setLoading(false); return; }

    const { data: donor } = await supabase
      .from('donors').select('id').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    if (!donor) { toast.error('Donor profile not found'); setLoading(false); return; }

    // Upload photos
    const photoUrls: string[] = [];
    for (const photo of photos) {
      const ext = photo.name.split('.').pop();
      const path = `donations/${donor.id}/${Date.now()}.${ext}`;
      const { data } = await supabase.storage
        .from('food-photos').upload(path, photo, { cacheControl: '3600' });
      if (data) {
        const { data: urlData } = supabase.storage.from('food-photos').getPublicUrl(path);
        photoUrls.push(urlData.publicUrl);
      }
    }

    // Insert donation
    const { data: donation, error } = await supabase.from('donations').insert({
      donor_id: donor.id,
      food_name: form.food_name,
      category: form.category as 'cooked',
      quantity_kg: parseFloat(form.quantity_kg),
      quantity_pax: form.quantity_pax ? parseInt(form.quantity_pax) : null,
      description: form.description || null,
      photo_urls: photoUrls.length > 0 ? photoUrls : null,
      pickup_address: location.address,
      pickup_lat: location.lat,
      pickup_lng: location.lng,
      pickup_from: form.pickup_from ? new Date(form.pickup_from).toISOString() : new Date().toISOString(),
      expires_at: new Date(form.expires_at).toISOString(),
    }).select('id').single();

    if (error || !donation) {
      toast.error('Failed to post donation: ' + (error?.message ?? 'unknown error'));
      setLoading(false);
      return;
    }

    // If a specific NGO was chosen, directly create a pickup for them
    if (selectedNgoId) {
      await supabase.from('pickups').insert({
        donation_id: donation.id,
        ngo_id: selectedNgoId,
        status: 'assigned',
      });
      await supabase.from('donations').update({ status: 'accepted' }).eq('id', donation.id);
      const chosenNgo = ngos.find(n => n.id === selectedNgoId);
      await notifyNgosOfNewDonation(supabase, { id: donation.id, food_name: form.food_name, quantity_kg: parseFloat(form.quantity_kg) }, selectedNgoId);
      toast.success(`✅ Donation sent directly to ${chosenNgo?.org_name ?? 'selected NGO'}!`);
    } else {
      await notifyNgosOfNewDonation(supabase, { id: donation.id, food_name: form.food_name, quantity_kg: parseFloat(form.quantity_kg) }, null);
      toast.success('🎉 Donation posted! All nearby NGOs have been notified.');
    }

    router.push('/donor/donations');
    setLoading(false);
  }

  const selectedNgo = ngos.find(n => n.id === selectedNgoId) ?? null;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/donor/dashboard" className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-gray-300 flex items-center justify-center hover:bg-white/10 transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Post a Donation</h1>
          <p className="text-sm text-gray-400 mt-0.5">Share your surplus food with nearby NGOs</p>
        </div>
      </div>

      {/* Step indicator — 4 steps */}
      <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-1">
        {STEPS.map((label, i) => {
          const s = i + 1;
          return (
            <div key={s} className="flex items-center gap-2 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                s < step
                  ? 'bg-[#4A6958] text-white'
                  : s === step
                    ? 'bg-[#4A6958] text-white ring-4 ring-[#4A6958]/30'
                    : 'bg-white/5 text-gray-500'
              }`}>
                {s < step ? <CheckCircle className="w-4 h-4" /> : s}
              </div>
              <span className={`text-sm whitespace-nowrap ${s <= step ? 'text-white font-medium' : 'text-gray-500'}`}>
                {label}
              </span>
              {s < STEPS.length && <div className="w-8 h-px bg-white/10 ml-1" />}
            </div>
          );
        })}
      </div>

      {/* Persistent banner showing a deep-linked / preselected NGO */}
      {selectedNgoId && step !== 3 && (
        <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3 mb-4">
          <Building2 className="w-4 h-4 text-blue-400 shrink-0" />
          <p className="text-sm text-blue-300 flex-1">
            📬 This donation will go directly to{' '}
            <strong>{ngos.find(n => n.id === selectedNgoId)?.org_name ?? 'the selected NGO'}</strong>
          </p>
          <button
            type="button"
            onClick={() => setSelectedNgoId(null)}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 underline shrink-0"
          >
            Change
          </button>
        </div>
      )}

      <GlowCard className="p-6">

        {/* ── Step 1: Food Details ──────────────────────────────────────── */}
        {step === 1 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Food Name *</label>
              <input className={inputClass} placeholder="e.g. Nasi Lemak, Mixed Curry" value={form.food_name} onChange={e => update('food_name', e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Category *</label>
                <select className={inputClass} value={form.category} onChange={e => update('category', e.target.value)}>
                  {categories.map(c => <option key={c} value={c} className="bg-[#1C1C1C] text-white">{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Quantity (kg) *</label>
                <input type="number" min="0.1" step="0.1" className={inputClass} placeholder="e.g. 5.5" value={form.quantity_kg} onChange={e => update('quantity_kg', e.target.value)} required />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Serves (pax)</label>
              <input type="number" min="1" className={inputClass} placeholder="Number of people it can serve" value={form.quantity_pax} onChange={e => update('quantity_pax', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Description</label>
              <textarea className={inputClass} rows={3} placeholder="Any allergens, handling instructions, special notes..." value={form.description} onChange={e => update('description', e.target.value)} />
            </div>
            <GlowButton onClick={() => setStep(2)} disabled={!form.food_name || !form.quantity_kg} color={GLOW_COLORS.indigo} className="w-full py-3">
              Next: Location & Time
            </GlowButton>
          </motion.div>
        )}

        {/* ── Step 2: Location & Time ────────────────────────────────────── */}
        {step === 2 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                <MapPin className="w-4 h-4 inline mr-1 text-green-400" />
                Pickup Location * — Click on map to set
              </label>
              <LocationPicker onLocationSelect={setLocation} darkMode />
              {location && (
                <p className="text-xs text-green-400 mt-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {location.address || `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  <Clock className="w-4 h-4 inline mr-1 text-gray-500" />
                  Pickup From
                </label>
                <input type="datetime-local" className={inputClass} value={form.pickup_from} onChange={e => update('pickup_from', e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  <Clock className="w-4 h-4 inline mr-1 text-red-400" />
                  Expires At *
                </label>
                <input type="datetime-local" className={inputClass} value={form.expires_at} onChange={e => update('expires_at', e.target.value)} required min={getLocalDateTimeString(new Date())} />
              </div>
            </div>
            <div className="flex gap-3">
              <GlowButton onClick={() => setStep(1)} variant="outline" color={GLOW_COLORS.sage} className="flex-1 py-3">Back</GlowButton>
              <GlowButton onClick={() => setStep(3)} disabled={!location || !form.expires_at} color={GLOW_COLORS.indigo} className="flex-1 py-3">
                Next: Choose NGO
              </GlowButton>
            </div>
          </motion.div>
        )}

        {/* ── Step 3: Choose NGO ─────────────────────────────────────────── */}
        {step === 3 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <h3 className="font-semibold text-white mb-1">Who should receive this donation?</h3>
              <p className="text-sm text-gray-400 mb-4">
                Select a specific NGO or let all nearby NGOs see and claim your donation.
              </p>

              {/* All NGOs option */}
              <button
                type="button"
                onClick={() => setSelectedNgoId(null)}
                className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all mb-3 ${
                  selectedNgoId === null
                    ? 'border-green-400/60 bg-green-400/10'
                    : 'border-white/10 hover:border-white/20 bg-white/5'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                  selectedNgoId === null ? 'bg-green-400/20' : 'bg-white/10'
                }`}>
                  <Users className={`w-5 h-5 ${selectedNgoId === null ? 'text-green-400' : 'text-gray-500'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold text-sm ${selectedNgoId === null ? 'text-green-300' : 'text-gray-200'}`}>
                    All NGOs (Recommended)
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    Visible to all nearby NGOs — first to accept picks it up
                  </div>
                </div>
                {selectedNgoId === null && <CheckCircle className="w-5 h-5 text-green-400 shrink-0" />}
              </button>

              {/* NGO map — only show NGOs that have set their location */}
              {ngos.some(n => n.lat && n.lng) && (
                <div className="mb-3">
                  <p className="text-xs text-gray-400 mb-1.5">📍 NGOs on the map — click a pin to select</p>
                  <LiveMap
                    ngos={ngos}
                    onNgoClick={handleNgoMapClick}
                    height="220px"
                    darkMode
                  />
                </div>
              )}

              {/* NGO list */}
              {ngosLoading ? (
                <div className="py-8 text-center text-sm text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  Loading NGOs...
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {ngos.map(ngo => (
                    <button
                      key={ngo.id}
                      type="button"
                      onClick={() => setSelectedNgoId(ngo.id === selectedNgoId ? null : ngo.id)}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all ${
                        selectedNgoId === ngo.id
                          ? 'border-blue-400/60 bg-blue-400/10'
                          : 'border-white/10 hover:border-white/20 bg-white/5'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                        selectedNgoId === ngo.id ? 'bg-blue-400/20' : 'bg-white/10'
                      }`}>
                        🏢
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-sm truncate ${selectedNgoId === ngo.id ? 'text-blue-300' : 'text-gray-200'}`}>
                            {ngo.org_name}
                          </span>
                          {ngo.is_verified && (
                            <span className="text-xs bg-green-400/20 text-green-300 px-1.5 py-0.5 rounded-full font-medium shrink-0">✅ Verified</span>
                          )}
                        </div>
                        {ngo.address && (
                          <div className="text-xs text-gray-500 mt-0.5 truncate">
                            📍 {ngo.address}
                          </div>
                        )}
                        {(ngo.capacity_kg || ngo.coverage_radius) && (
                          <div className="text-xs text-gray-500 mt-0.5">
                            {ngo.capacity_kg ? `📦 ${ngo.capacity_kg} kg capacity` : ''}
                            {ngo.capacity_kg && ngo.coverage_radius ? ' · ' : ''}
                            {ngo.coverage_radius ? `🗺️ ${ngo.coverage_radius} km radius` : ''}
                          </div>
                        )}
                        {!ngo.lat && !ngo.lng && (
                          <div className="text-xs text-amber-400 mt-0.5">⚠️ Location not set by NGO</div>
                        )}
                      </div>
                      {selectedNgoId === ngo.id && <CheckCircle className="w-5 h-5 text-blue-400 shrink-0" />}
                    </button>
                  ))}
                  {ngos.length === 0 && (
                    <div className="py-6 text-center text-sm text-gray-500">
                      <Building2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      No NGOs registered yet
                    </div>
                  )}
                </div>
              )}

              {/* Selection summary */}
              <div className={`mt-3 p-3 rounded-xl text-sm ${selectedNgoId ? 'bg-blue-400/10 text-blue-300 border border-blue-400/20' : 'bg-green-400/10 text-green-300 border border-green-400/20'}`}>
                {selectedNgoId
                  ? `📬 Donation will go directly to: ${selectedNgo?.org_name ?? 'selected NGO'}`
                  : '📡 Donation will be visible to all nearby NGOs'}
              </div>
            </div>

            <div className="flex gap-3">
              <GlowButton onClick={() => setStep(2)} variant="outline" color={GLOW_COLORS.sage} className="flex-1 py-3">Back</GlowButton>
              <GlowButton onClick={() => setStep(4)} color={GLOW_COLORS.indigo} className="flex-1 py-3">
                Next: Photos
              </GlowButton>
            </div>
          </motion.div>
        )}

        {/* ── Step 4: Photos ─────────────────────────────────────────────── */}
        {step === 4 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Food Photos (up to 5)</label>
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  isDragActive ? 'border-green-400/60 bg-green-400/10' : 'border-white/15 hover:border-green-400/40 bg-white/5'
                }`}
              >
                <input {...getInputProps()} />
                <Upload className="w-8 h-8 mx-auto mb-3 text-gray-500" />
                <p className="text-sm text-gray-400">Drop photos here, or click to select</p>
                <p className="text-xs text-gray-500 mt-1">Max 5MB per image</p>
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 mt-3">
                  {photos.map((f, i) => (
                    <div key={i} className="relative aspect-square">
                      <img src={URL.createObjectURL(f)} className="w-full h-full object-cover rounded-lg" alt="" />
                      <button
                        type="button"
                        onClick={() => setPhotos(p => p.filter((_, j) => j !== i))}
                        className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary */}
            <div className="bg-green-400/10 border border-green-400/20 rounded-xl p-4 text-sm">
              <div className="font-semibold text-green-300 mb-2">Summary</div>
              <div className="space-y-1 text-green-200/90">
                <div>🍱 {form.food_name} ({form.category})</div>
                <div>⚖️ {form.quantity_kg} kg{form.quantity_pax ? ` / ${form.quantity_pax} pax` : ''}</div>
                <div>📍 {location?.address || 'Location set'}</div>
                <div>⏰ Expires: {form.expires_at && new Date(form.expires_at).toLocaleString()}</div>
                <div>{selectedNgoId ? `🏢 Directed to: ${selectedNgo?.org_name}` : '📡 Available to all NGOs'}</div>
              </div>
            </div>

            <div className="flex gap-3">
              <GlowButton onClick={() => setStep(3)} variant="outline" color={GLOW_COLORS.sage} className="flex-1 py-3">Back</GlowButton>
              <GlowButton onClick={handleSubmit} disabled={loading} color={GLOW_COLORS.green} className="flex-1 py-3">
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting...</>
                  : selectedNgoId ? `📬 Send to ${selectedNgo?.org_name}` : '🚀 Post to All NGOs'}
              </GlowButton>
            </div>
          </motion.div>
        )}
      </GlowCard>
    </div>
  );
}

export default function NewDonationPage() {
  return (
    <Suspense>
      <NewDonationForm />
    </Suspense>
  );
}
