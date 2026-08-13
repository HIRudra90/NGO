// @ts-nocheck
'use client';
import { useState, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import {
  Upload, MapPin, Clock, Package, Loader2, X, ChevronLeft,
  Building2, CheckCircle, Users, CreditCard, Smartphone, ShieldCheck, Star, HeartHandshake, DollarSign
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { notifyNgosOfNewDonation } from '@/lib/notify';
import { updateDonorRating } from '@/lib/ratings';
import toast from 'react-hot-toast';
import Link from 'next/link';
import GlowCard from '@/components/donor/GlowCard';
import GlowButton from '@/components/donor/GlowButton';
import { GLOW_COLORS } from '@/components/donor/glowTheme';

const LocationPicker = dynamic(() => import('@/components/map/LocationPicker'), { ssr: false });
const LiveMap = dynamic(() => import('@/components/map/LiveMap'), { ssr: false });

const categories = ['food', 'cloth', 'blanket', 'medicine', 'tree', 'financial_support'];
const financialCauses = ['food', 'cloth', 'blanket', 'medicine', 'tree', 'volunteer_service'];

const STEPS = ['Donation Details', 'Location & Time', 'Choose NGO', 'Photos'];

const inputClass = 'w-full bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl px-3.5 py-2.5 focus:border-green-400 focus:outline-none transition-colors';

function NewDonationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedNgoId = searchParams.get('ngoId');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState<File[]>([]);

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'mobile'>('card');
  const [cardData, setCardData] = useState({ name: '', number: '', expiry: '', cvc: '' });
  const [mobileData, setMobileData] = useState({ provider: 'bKash', number: '', trxId: '' });

  const getLocalDateTimeString = (date: Date) => {
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  };

  const [location, setLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [form, setForm] = useState({
    food_name: '',
    category: 'food',
    quantity_kg: '',
    quantity_pax: '',
    description: '',
    financial_cause: 'food',
    financial_amount: '',
    pickup_from: getLocalDateTimeString(new Date()),
    expires_at: getLocalDateTimeString(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  });

  // NGO selection state
  const [ngos, setNgos] = useState<any[]>([]);
  const [ngosLoading, setNgosLoading] = useState(true);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(preselectedNgoId || null);

  const update = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleNgoMapClick = useCallback((ngo: any) => setSelectedNgoId(ngo.id), []);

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
  }, [preselectedNgoId]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setPhotos(prev => [...prev, ...acceptedFiles].slice(0, 5));
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/*': [] }, maxSize: 5 * 1024 * 1024,
  });

  const isFinancial = form.category === 'financial_support';

  // Submit standard physical donation
  async function handleSubmit() {
    if (!location) { toast.error('Please select a pickup location'); return; }
    if (!form.food_name || !form.quantity_kg || !form.expires_at) {
      toast.error('Please fill all required fields'); return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error('Not authenticated'); setLoading(false); return; }

    const { getOrCreateDonor } = await import('@/lib/donor');
    const donor = await getOrCreateDonor(supabase, user);
    if (!donor) { toast.error('Failed to resolve donor profile. Please try logging in again.'); setLoading(false); return; }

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
    let { data: donation, error } = await supabase.from('donations').insert({
      donor_id: donor.id,
      food_name: form.food_name,
      category: form.category,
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

    // Fallback if Postgres check constraint rejects category (e.g. food, cloth, blanket, medicine, tree, financial_support)
    if (error && (error.message.includes('category') || error.message.includes('check constraint'))) {
      const categoryFallbackMap: Record<string, string> = {
        food: 'mixed',
        cloth: 'other',
        blanket: 'other',
        medicine: 'other',
        tree: 'other',
        financial_support: 'other',
      };
      const fallbackCat = categoryFallbackMap[form.category] || 'other';

      const retry = await supabase.from('donations').insert({
        donor_id: donor.id,
        food_name: form.food_name,
        category: fallbackCat,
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

      donation = retry.data;
      error = retry.error;
    }

    if (error || !donation) {
      toast.error('Failed to post donation: ' + (error?.message ?? 'unknown error'));
      setLoading(false);
      return;
    }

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

  // Handle Financial Support payment & direct submission to Admin
  async function handleFinancialPayment() {
    const amount = parseFloat(form.financial_amount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid donation amount');
      return;
    }

    if (paymentMethod === 'card' && (!cardData.number || !cardData.name)) {
      toast.error('Please fill in card payment details');
      return;
    }
    if (paymentMethod === 'mobile' && !mobileData.number) {
      toast.error('Please fill in mobile banking details');
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error('Not authenticated'); setLoading(false); return; }

    const { getOrCreateDonor } = await import('@/lib/donor');
    const donor = await getOrCreateDonor(supabase, user);
    if (!donor) { toast.error('Failed to resolve donor profile. Please try logging in again.'); setLoading(false); return; }

    const causeLabel = form.financial_cause === 'volunteer_service'
      ? 'Volunteer Service'
      : form.financial_cause.charAt(0).toUpperCase() + form.financial_cause.slice(1);

    const paymentMeta = paymentMethod === 'card'
      ? `Paid via Card (${cardData.number.slice(-4) || 'xxxx'})`
      : `Paid via ${mobileData.provider} (${mobileData.number})`;

    const fullDescription = `[Financial Support → ${causeLabel} | ${paymentMeta}] ${form.description || ''}`.trim();
    const foodTitle = `Financial Support (${causeLabel})`;

    // Insert donation record — goes directly to Admin (no NGO, completed status)
    let { data: donation, error } = await supabase.from('donations').insert({
      donor_id: donor.id,
      food_name: foodTitle,
      category: 'financial_support',
      quantity_kg: amount,
      quantity_pax: Math.round(amount),
      description: fullDescription,
      pickup_address: 'Direct Admin Financial Fund',
      pickup_lat: 0,
      pickup_lng: 0,
      pickup_from: new Date().toISOString(),
      expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'completed',
    }).select('id').single();

    // Fallback if Postgres check constraint rejects 'financial_support' category
    if (error && (error.message.includes('category') || error.message.includes('check constraint'))) {
      const fallback = await supabase.from('donations').insert({
        donor_id: donor.id,
        food_name: foodTitle,
        category: 'other',
        quantity_kg: amount,
        quantity_pax: Math.round(amount),
        description: fullDescription,
        pickup_address: 'Direct Admin Financial Fund',
        pickup_lat: 0,
        pickup_lng: 0,
        pickup_from: new Date().toISOString(),
        expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'completed',
      }).select('id').single();
      donation = fallback.data;
      error = fallback.error;
    }

    if (error || !donation) {
      toast.error('Payment processing failed: ' + (error?.message ?? 'Unknown error'));
      setLoading(false);
      return;
    }

    // Insert completed pickup marked with 5-Star auto rating!
    await supabase.from('pickups').insert({
      donation_id: donation.id,
      ngo_id: null,
      status: 'delivered',
      rating: 5,
      food_rating: 5,
      donor_rating: 5,
      notes: `Financial Support deposit of $${amount} to Admin Fund`,
    });

    // Update donor rating in DB to count auto 5 stars
    await updateDonorRating(supabase, donor.id);

    toast.success(`💖 Financial support of $${amount} received! Thank you for supporting the Admin Fund. (⭐ 5.0 Star Rating awarded!)`);
    setShowPaymentModal(false);
    setLoading(false);
    router.push('/donor/donations');
  }

  const selectedNgo = ngos.find(n => n.id === selectedNgoId) ?? null;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Page Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link href="/donor/dashboard" className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-gray-300 flex items-center justify-center hover:bg-white/10 transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Post a Donation</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {isFinancial ? 'Provide financial support directly to the Admin Fund' : 'Share surplus food & goods with nearby NGOs'}
          </p>
        </div>
      </div>

      {/* Step Indicator — Only shown for non-financial donations */}
      {!isFinancial && (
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
      )}

      {/* Persistent NGO preselection banner for physical donations */}
      {!isFinancial && selectedNgoId && step !== 3 && (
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

        {/* ── Category & Details Form ──────────────────────────────────── */}
        {(step === 1 || isFinancial) && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            
            {/* Category Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Donation Category *</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {categories.map(c => {
                  const active = form.category === c;
                  const labels: Record<string, string> = {
                    food: '🍱 Food',
                    cloth: '👕 Cloth',
                    blanket: '🧣 Blanket',
                    medicine: '💊 Medicine',
                    tree: '🌳 Tree',
                    financial_support: '💰 Financial'
                  };
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => update('category', c)}
                      className={`py-2.5 px-2 text-xs font-semibold rounded-xl border transition-all text-center ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-lg shadow-amber-500/10'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {labels[c] || c}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FINANCIAL SUPPORT FLOW — Strict Minimal Inputs (Cause, Amount, Details) */}
            {isFinancial ? (
              <div className="space-y-5 pt-2">
                <div className="p-4 bg-gradient-to-br from-amber-500/10 to-yellow-500/5 border border-amber-500/20 rounded-2xl">
                  <div className="flex items-center gap-3 text-amber-300 font-semibold text-base mb-1">
                    <HeartHandshake className="w-5 h-5 text-amber-400" />
                    Admin Emergency Financial Fund
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed">
                    Financial contributions go directly to the Admin account to support urgent community causes and emergency logistics. All financial donors receive an automatic <strong>⭐ 5.0 Star Rating</strong>!
                  </p>
                </div>

                {/* 1. Cause Selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Select Cause to Fund *</label>
                  <select
                    className={inputClass}
                    value={form.financial_cause}
                    onChange={e => update('financial_cause', e.target.value)}
                    required
                  >
                    {financialCauses.map(c => (
                      <option key={c} value={c} className="bg-[#1C1C1C] text-white">
                        {c === 'volunteer_service' ? 'Volunteer Service Support' : `${c.charAt(0).toUpperCase() + c.slice(1)} Relief Cause`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Amount Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Donation Amount ($) *</label>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 text-amber-400 absolute left-3.5 top-3.5" />
                    <input
                      type="number"
                      min="1"
                      step="any"
                      className={`${inputClass} pl-9 text-lg font-semibold text-amber-300`}
                      placeholder="Enter amount e.g. 50"
                      value={form.financial_amount}
                      onChange={e => update('financial_amount', e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* 3. Details Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Contribution Notes / Details</label>
                  <textarea
                    className={inputClass}
                    rows={3}
                    placeholder="Optional message or details regarding your financial support..."
                    value={form.description}
                    onChange={e => update('description', e.target.value)}
                  />
                </div>

                {/* Direct Action Button to Open Payment Modal */}
                <GlowButton
                  type="button"
                  onClick={() => {
                    const amt = parseFloat(form.financial_amount);
                    if (isNaN(amt) || amt <= 0) {
                      toast.error('Please enter a valid donation amount');
                      return;
                    }
                    setShowPaymentModal(true);
                  }}
                  disabled={!form.financial_amount || parseFloat(form.financial_amount) <= 0}
                  color={GLOW_COLORS.gold}
                  className="w-full py-3.5 text-base font-bold flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-5 h-5" />
                  Proceed to Payment (${form.financial_amount || '0'})
                </GlowButton>
              </div>
            ) : (
              /* PHYSICAL DONATION FLOW — Standard Inputs */
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Item / Food Name *</label>
                  <input
                    className={inputClass}
                    placeholder="e.g. 20 Meal Packs, Warm Clothes, Medical Supplies"
                    value={form.food_name}
                    onChange={e => update('food_name', e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1.5">Quantity (kg / units) *</label>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      className={inputClass}
                      placeholder="e.g. 10.5"
                      value={form.quantity_kg}
                      onChange={e => update('quantity_kg', e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1.5">Serves (pax / count)</label>
                    <input
                      type="number"
                      min="1"
                      className={inputClass}
                      placeholder="Number of people"
                      value={form.quantity_pax}
                      onChange={e => update('quantity_pax', e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Description & Handling Notes</label>
                  <textarea
                    className={inputClass}
                    rows={3}
                    placeholder="Any allergens, instructions, or specific item details..."
                    value={form.description}
                    onChange={e => update('description', e.target.value)}
                  />
                </div>

                <GlowButton
                  onClick={() => setStep(2)}
                  disabled={!form.food_name || !form.quantity_kg}
                  color={GLOW_COLORS.indigo}
                  className="w-full py-3"
                >
                  Next: Location & Time
                </GlowButton>
              </>
            )}
          </motion.div>
        )}

        {/* ── Step 2: Location & Time (Physical Donations Only) ────────── */}
        {!isFinancial && step === 2 && (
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

        {/* ── Step 3: Choose NGO (Physical Donations Only) ─────────────── */}
        {!isFinancial && step === 3 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <h3 className="font-semibold text-white mb-1">Who should receive this donation?</h3>
              <p className="text-sm text-gray-400 mb-4">
                Select a specific NGO or let all nearby NGOs see and claim your donation.
              </p>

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
                      </div>
                      {selectedNgoId === ngo.id && <CheckCircle className="w-5 h-5 text-blue-400 shrink-0" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <GlowButton onClick={() => setStep(2)} variant="outline" color={GLOW_COLORS.sage} className="flex-1 py-3">Back</GlowButton>
              <GlowButton onClick={() => setStep(4)} color={GLOW_COLORS.indigo} className="flex-1 py-3">
                Next: Photos
              </GlowButton>
            </div>
          </motion.div>
        )}

        {/* ── Step 4: Photos (Physical Donations Only) ──────────────────── */}
        {!isFinancial && step === 4 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Item / Food Photos (up to 5)</label>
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

      {/* ── PAYMENT MODAL FOR FINANCIAL SUPPORT ─────────────────────────── */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-[#181C1A] border border-amber-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative text-white"
            >
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 rounded-lg bg-white/5 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Financial Payment Gateway</h2>
                  <p className="text-xs text-amber-300 font-medium">Direct Deposit to FoodLink Admin Fund</p>
                </div>
              </div>

              {/* Summary Card */}
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-6 text-sm flex justify-between items-center">
                <div>
                  <div className="text-xs text-amber-300/80">Cause Selected</div>
                  <div className="font-semibold text-white capitalize">
                    {form.financial_cause === 'volunteer_service' ? 'Volunteer Service' : form.financial_cause} Support
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-amber-300/80">Total Amount</div>
                  <div className="text-2xl font-bold text-amber-400">${parseFloat(form.financial_amount || 0).toFixed(2)}</div>
                </div>
              </div>

              {/* Payment Tabs */}
              <div className="grid grid-cols-2 gap-2 mb-6">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`py-3 px-4 rounded-xl border flex items-center justify-center gap-2 font-medium text-sm transition-all ${
                    paymentMethod === 'card'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4" /> Card Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('mobile')}
                  className={`py-3 px-4 rounded-xl border flex items-center justify-center gap-2 font-medium text-sm transition-all ${
                    paymentMethod === 'mobile'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4" /> Mobile Banking
                </button>
              </div>

              {/* Card Form */}
              {paymentMethod === 'card' && (
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1">Cardholder Name</label>
                    <input
                      className={inputClass}
                      placeholder="John Doe"
                      value={cardData.name}
                      onChange={e => setCardData(p => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1">Card Number</label>
                    <input
                      className={inputClass}
                      placeholder="4242 4242 4242 4242"
                      value={cardData.number}
                      onChange={e => setCardData(p => ({ ...p, number: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1">Expiry (MM/YY)</label>
                      <input
                        className={inputClass}
                        placeholder="12/28"
                        value={cardData.expiry}
                        onChange={e => setCardData(p => ({ ...p, expiry: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1">CVC / CVV</label>
                      <input
                        className={inputClass}
                        type="password"
                        placeholder="123"
                        maxLength={4}
                        value={cardData.cvc}
                        onChange={e => setCardData(p => ({ ...p, cvc: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Mobile Banking Form */}
              {paymentMethod === 'mobile' && (
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">Select Mobile Banking Service</label>
                    <div className="grid grid-cols-4 gap-2">
                      {['bKash', 'Nagad', 'Rocket', 'Upay'].map(provider => (
                        <button
                          key={provider}
                          type="button"
                          onClick={() => setMobileData(p => ({ ...p, provider }))}
                          className={`py-2 px-1 text-xs font-bold rounded-xl border text-center transition-all ${
                            mobileData.provider === provider
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                          }`}
                        >
                          {provider}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1">{mobileData.provider} Account / Mobile Number</label>
                    <input
                      className={inputClass}
                      placeholder="01700000000"
                      value={mobileData.number}
                      onChange={e => setMobileData(p => ({ ...p, number: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1">Transaction ID / Reference (Optional)</label>
                    <input
                      className={inputClass}
                      placeholder="TRX98234723"
                      value={mobileData.trxId}
                      onChange={e => setMobileData(p => ({ ...p, trxId: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 border border-green-500/20 p-3 rounded-xl mb-6">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Secured Admin Deposit — ⭐ Automatically awards 5.0 Star Donor Rating upon success.</span>
              </div>

              <GlowButton
                onClick={handleFinancialPayment}
                disabled={loading}
                color={GLOW_COLORS.gold}
                className="w-full py-3.5 text-base font-bold"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" /> Processing Payment...
                  </span>
                ) : (
                  `Pay & Complete $${parseFloat(form.financial_amount || 0).toFixed(2)}`
                )}
              </GlowButton>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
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
