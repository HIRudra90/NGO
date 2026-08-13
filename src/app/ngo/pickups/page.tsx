// @ts-nocheck
'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { notifyDonorForDonation } from '@/lib/notify';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { Truck, User, MapPin, Clock, ChevronRight, ChevronLeft, CheckCircle, Phone, RefreshCw, Star } from 'lucide-react';
import FoodIcon from '@/components/shared/FoodIcon';
import VolunteerProfileModal from '@/components/ngo/VolunteerProfileModal';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import GlowCard from '@/components/ngo/GlowCard';
import GlowButton from '@/components/ngo/GlowButton';
import GlowBadge from '@/components/ngo/GlowBadge';
import ReportButton from '@/components/ngo/ReportButton';
import { GLOW_COLORS } from '@/components/ngo/glowTheme';

interface Pickup {
  id: string;
  status: string;
  created_at: string;
  pickup_at: string | null;
  delivered_at: string | null;
  notes: string | null;
  rating: number | null;
  volunteer_id: string | null;
  food_rating: number | null;
  donor_rating: number | null;
  donations: {
    id: string;
    donor_id: string;
    food_name: string;
    category: string;
    quantity_kg: number;
    quantity_pax: number | null;
    pickup_address: string | null;
    pickup_lat: number;
    pickup_lng: number;
    expires_at: string;
    photo_urls: string[] | null;
    donors: { org_name: string } | null;
  } | null;
  volunteers: { id: string; name: string; phone: string | null; vehicle: string | null; plate_no: string | null; avatar_url: string | null } | null;
}

interface Volunteer {
  id: string;
  name: string;
  phone: string | null;
  vehicle: string | null;
  avatar_url: string | null;
  is_available: boolean;
}

const STATUS_STEPS = ['assigned', 'en_route', 'arrived', 'collected', 'delivered'];
const STATUS_LABELS: Record<string, string> = {
  assigned: 'Assigned', en_route: 'En Route', arrived: 'Arrived',
  collected: 'Collected', delivered: 'Delivered'
};
const STATUS_HEX: Record<string, string> = {
  assigned: '#3b82f6',
  en_route: '#f59e0b',
  arrived: '#f97316',
  collected: '#8b5cf6',
  delivered: '#22c55e',
};
export default function NGOPickupsPage() {
  const supabase = createClient();
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('active');
  const [selected, setSelected] = useState<Pickup | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [assigningVolunteer, setAssigningVolunteer] = useState<string | null>(null);
  const [ngoId, setNgoId] = useState<string | null>(null);
  const [profileVolunteerId, setProfileVolunteerId] = useState<string | null>(null);
  const [ngoName, setNgoName] = useState<string>('An NGO');
  const [hoverFoodStar, setHoverFoodStar] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (!ngoId) return;
    const channel = supabase.channel('pickups-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pickups' }, fetchData)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [ngoId]);

  async function fetchData() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const { data: ngo, error: ngoError } = await supabase
      .from('ngos')
      .select('id, org_name')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!ngo) {
      toast.error('NGO profile not found. Please complete your profile.');
      setLoading(false);
      return;
    }

    setNgoId(ngo.id);
    setNgoName(ngo.org_name || 'An NGO');

    const [{ data: pickupsData, error: pickupError }, { data: vols }] = await Promise.all([
      supabase.from('pickups')
        .select(`
          id, status, created_at, pickup_at, delivered_at, notes, rating, volunteer_id, food_rating, donor_rating,
          donations ( id, donor_id, food_name, category, quantity_kg, quantity_pax, pickup_address, pickup_lat, pickup_lng, expires_at, photo_urls, donors ( org_name ) ),
          volunteers ( id, name, phone, vehicle, plate_no, avatar_url )
        `)
        .eq('ngo_id', ngo.id)
        .order('created_at', { ascending: false }),
      supabase.from('volunteers')
        .select('id, name, phone, vehicle, avatar_url, is_available')
        .eq('ngo_id', ngo.id)
        .order('name'),
    ]);

    if (pickupError) {
      toast.error('Failed to load pickups: ' + pickupError.message);
    }

    setPickups((pickupsData as Pickup[]) || []);
    setVolunteers((vols as Volunteer[]) || []);

    if (selected) {
      const updated = (pickupsData as Pickup[])?.find(p => p.id === selected.id);
      if (updated) setSelected(updated);
    }
    setLoading(false);
  }

  async function advanceStatus(pickup: Pickup) {
    const currentIdx = STATUS_STEPS.indexOf(pickup.status);
    if (currentIdx >= STATUS_STEPS.length - 1) return;
    const nextStatus = STATUS_STEPS[currentIdx + 1];
    setUpdatingId(pickup.id);

    const updates: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'collected') updates.pickup_at = new Date().toISOString();
    if (nextStatus === 'delivered') updates.delivered_at = new Date().toISOString();

    const { error } = await supabase.from('pickups').update(updates).eq('id', pickup.id);

    if (nextStatus === 'delivered' || nextStatus === 'collected') {
      await supabase.from('donations')
        .update({ status: nextStatus === 'delivered' ? 'completed' : 'in_transit' })
        .eq('id', pickup.donations?.id);
    }

    // Free up the volunteer when delivery is complete
    if (nextStatus === 'delivered' && pickup.volunteer_id) {
      await supabase.from('volunteers').update({ is_available: true }).eq('id', pickup.volunteer_id);
      toast.success(`Delivered! Volunteer is now available again.`);
    } else if (error) {
      toast.error('Failed to update status');
    } else {
      toast.success(`Status updated to ${STATUS_LABELS[nextStatus]}`);
    }

    // Notify the donor on key milestones
    if (!error && pickup.donations?.id) {
      if (nextStatus === 'en_route') {
        await notifyDonorForDonation(
          supabase, pickup.donations.id, 'pickup_accepted',
          'Your volunteer is on the way! 🚗',
          pickup.volunteers
            ? `${pickup.volunteers.name} (${ngoName}) is heading to your pickup location now.`
            : `${ngoName}'s volunteer is heading to your pickup location.`,
          { donation_id: pickup.donations.id }
        );
      } else if (nextStatus === 'delivered') {
        await notifyDonorForDonation(
          supabase, pickup.donations.id, 'pickup_completed',
          'Your donation was delivered! 🎉',
          `${ngoName} confirmed delivery. Thank you for reducing food waste!`,
          { donation_id: pickup.donations.id }
        );
      }
    }

    await fetchData();
    setUpdatingId(null);
  }

  async function assignVolunteer(pickupId: string, volunteerId: string) {
    if (!volunteerId) return;
    setAssigningVolunteer(pickupId);

    // Find old volunteer on this pickup to free them up
    const currentPickup = pickups.find(p => p.id === pickupId);
    if (currentPickup?.volunteer_id && currentPickup.volunteer_id !== volunteerId) {
      // Free the old volunteer
      await supabase.from('volunteers').update({ is_available: true }).eq('id', currentPickup.volunteer_id);
    }

    // Assign new volunteer
    const { error } = await supabase.from('pickups').update({ volunteer_id: volunteerId }).eq('id', pickupId);

    // Mark new volunteer as unavailable
    await supabase.from('volunteers').update({ is_available: false }).eq('id', volunteerId);

    if (error) toast.error('Failed to assign volunteer');
    else toast.success('Volunteer assigned successfully!');

    await fetchData();
    setAssigningVolunteer(null);
  }

  async function submitReview(pickup: Pickup, field: 'food_rating', stars: number) {
    setSubmittingReview(true);
    try {
      const { submitPickupDonorRating } = await import('@/lib/ratings');
      await submitPickupDonorRating(supabase, pickup.id, stars);

      const donationId = pickup.donations?.id;
      if (donationId) {
        await notifyDonorForDonation(
          supabase, donationId, 'donor_review_received',
          'An NGO rated your food!',
          `${ngoName} gave you ${stars}/5 stars for food quality — this is now your donor rating.`,
          { donation_id: donationId }
        );
      }

      toast.success(`Thanks! Review submitted (${stars}/5 stars)`);
      await fetchData();
    } catch (err: any) {
      toast.error('Failed to submit review: ' + (err?.message || 'Unknown error'));
    }
    setSubmittingReview(false);
  }

  const activePickups = pickups.filter(p => p.status !== 'delivered');
  const completedPickups = pickups.filter(p => p.status === 'delivered');
  const displayed = filter === 'active' ? activePickups : completedPickups;

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-blue-400" /> Pickups
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {activePickups.length} active · {completedPickups.length} completed
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <button
            onClick={fetchData}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 transition-colors border border-white/10"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {['active', 'completed'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-colors
                ${filter === f ? 'text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10 border border-white/10'}`}
              style={filter === f ? {
                background: `linear-gradient(135deg, ${GLOW_COLORS.blue}, ${GLOW_COLORS.blue}cc)`,
                boxShadow: `0 0 18px ${GLOW_COLORS.blue}66, 0 0 0 1px ${GLOW_COLORS.blue}55`,
              } : undefined}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* List — full-width below md when no pickup is selected; a fixed-width column
            alongside the detail panel at md: and up, exactly as before. */}
        <div className={clsx(selected ? 'hidden md:block' : 'block', 'w-full md:w-80 flex-shrink-0 overflow-y-auto space-y-3 pr-2')}>
          {loading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4 animate-pulse">
                <div className="h-4 bg-white/10 rounded w-2/3 mb-2" />
                <div className="h-3 bg-white/5 rounded w-1/2" />
              </div>
            ))
          ) : displayed.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <Truck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No {filter} pickups</p>
              {filter === 'active' && (
                <p className="text-xs mt-2 text-gray-500">Accept donations from the Map or Dashboard to create pickups.</p>
              )}
            </div>
          ) : displayed.map((pickup, i) => (
            <motion.button key={pickup.id}
              initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
              onClick={() => setSelected(pickup)}
              className={`w-full text-left rounded-2xl p-4 border transition-all bg-white/5
                ${selected?.id === pickup.id ? 'border-blue-400/60 shadow-[0_0_20px_rgba(59,130,246,0.25)]' : 'border-white/10 hover:border-white/20'}`}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-start gap-2.5">
                  <FoodIcon category={pickup.donations?.category || 'other'} photoUrl={pickup.donations?.photo_urls?.[0]} size={32} />
                  <div>
                    <p className="font-semibold text-sm text-white">
                      {pickup.donations?.food_name}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{pickup.donations?.quantity_kg} kg</p>
                  </div>
                </div>
                <GlowBadge color={STATUS_HEX[pickup.status]}>{STATUS_LABELS[pickup.status]}</GlowBadge>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Clock className="w-3 h-3" />
                {format(new Date(pickup.created_at), 'dd MMM, h:mm a')}
              </div>
              {pickup.volunteers ? (
                <div className="flex items-center gap-1 mt-1.5 text-xs text-green-400">
                  <User className="w-3 h-3" /> {pickup.volunteers.name}
                </div>
              ) : (
                <div className="flex items-center gap-1 mt-1.5 text-xs text-amber-400">
                  <User className="w-3 h-3" /> No volunteer assigned
                </div>
              )}
            </motion.button>
          ))}
        </div>

        {/* Detail Panel — below md, a full-screen overlay over the list (with a back button)
            instead of a side panel, since there's no room to show both at once. */}
        <div className={clsx(selected ? 'fixed md:static inset-0 z-40 md:z-auto bg-[#0a0a1a] md:bg-transparent p-4 md:p-0' : 'hidden md:block', 'flex-1 overflow-y-auto')}>
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div key={selected.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }} className="space-y-4">

                <button
                  onClick={() => setSelected(null)}
                  className="md:hidden flex items-center gap-1.5 text-sm text-gray-400 hover:text-white mb-2 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Back to list
                </button>

                {/* Status Progress */}
                <GlowCard accent={GLOW_COLORS.blue}>
                  <h2 className="font-semibold text-white mb-5">Pickup Progress</h2>
                  <div className="relative flex justify-between mb-2">
                    {STATUS_STEPS.map((step, i) => {
                      const idx = STATUS_STEPS.indexOf(selected.status);
                      return (
                        <div key={step} className="flex flex-col items-center gap-1 flex-1">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${i <= idx ? 'text-white' : 'border-white/15 text-gray-500'}`}
                            style={i <= idx ? {
                              background: GLOW_COLORS.blue,
                              borderColor: GLOW_COLORS.blue,
                              boxShadow: `0 0 12px ${GLOW_COLORS.blue}88`,
                            } : undefined}
                          >
                            {i < idx ? <CheckCircle className="w-4 h-4" /> : i + 1}
                          </div>
                          <span className={`text-[10px] text-center ${i <= idx ? 'text-blue-400 font-medium' : 'text-gray-500'}`}>
                            {STATUS_LABELS[step]}
                          </span>
                        </div>
                      );
                    })}
                    <div className="absolute top-4 left-6 right-6 h-0.5 bg-white/10 -z-10">
                      <div className="h-full transition-all duration-700"
                        style={{ width: `${(STATUS_STEPS.indexOf(selected.status) / (STATUS_STEPS.length - 1)) * 100}%`, background: GLOW_COLORS.blue }} />
                    </div>
                  </div>

                  {selected.status !== 'delivered' && (
                    <GlowButton
                      onClick={() => advanceStatus(selected)}
                      disabled={!!updatingId}
                      className="mt-5 w-full"
                      color={GLOW_COLORS.blue}
                    >
                      {updatingId === selected.id ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : <ChevronRight className="w-4 h-4" />}
                      Mark as {STATUS_LABELS[STATUS_STEPS[STATUS_STEPS.indexOf(selected.status) + 1]] || ''}
                    </GlowButton>
                  )}

                  {selected.status === 'delivered' && (
                    <div className="mt-4 flex items-center gap-2 text-green-400 bg-green-500/10 rounded-xl p-3 text-sm font-medium border border-green-500/20">
                      <CheckCircle className="w-5 h-5" />
                      Pickup completed successfully!
                    </div>
                  )}
                </GlowCard>

                {/* Food Info */}
                {selected.donations && (
                  <GlowCard>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-white">Food Details</h3>
                      <ReportButton
                        buttonLabel="Report"
                        targets={[
                          { type: 'donor', id: selected.donations.donor_id, label: selected.donations.donors?.org_name ?? 'this donor' },
                          { type: 'donation', id: selected.donations.id, label: selected.donations.food_name },
                        ]}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-gray-400 text-xs">Food</p>
                        <p className="font-medium text-white">{selected.donations.food_name}</p>
                      </div>
                      <div>
                        <p className="text-gray-400 text-xs">Quantity</p>
                        <p className="font-medium text-white">{selected.donations.quantity_kg} kg
                          {selected.donations.quantity_pax ? ` / ${selected.donations.quantity_pax} pax` : ''}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-gray-400 text-xs">Pickup Address</p>
                        <p className="font-medium text-white">{selected.donations.pickup_address || 'See map'}</p>
                      </div>
                    </div>
                    <a
                      href={`https://maps.google.com/?q=${selected.donations.pickup_lat},${selected.donations.pickup_lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="mt-3 block w-full text-center py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm text-gray-300 transition-colors"
                    >
                      Open in Google Maps ↗
                    </a>
                  </GlowCard>
                )}

                {/* Review Donor (= food rating) — only once delivered. The food rating doubles as the donor's overall rating. */}
                {selected.status === 'delivered' && (
                  <GlowCard accent={GLOW_COLORS.amber}>
                    <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-400" /> Rate {selected.donations?.donors?.org_name ?? 'the Donor'}
                    </h3>

                    <div>
                      <p className="text-xs text-gray-400 mb-1.5">Food Quality — this also sets the donor's rating</p>
                      {selected.food_rating ? (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map(n => (
                            <Star key={n} className={`w-5 h-5 ${n <= selected.food_rating! ? 'fill-amber-400 text-amber-400' : 'text-gray-600'}`} />
                          ))}
                          <span className="text-sm text-gray-400 ml-1">({selected.food_rating}/5)</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map(n => (
                            <button
                              key={n}
                              type="button"
                              disabled={submittingReview}
                              onMouseEnter={() => setHoverFoodStar(n)}
                              onMouseLeave={() => setHoverFoodStar(0)}
                              onClick={() => submitReview(selected, 'food_rating', n)}
                              className="disabled:opacity-50"
                            >
                              <Star className={`w-6 h-6 transition-colors ${
                                n <= hoverFoodStar ? 'fill-amber-400 text-amber-400' : 'text-gray-600 hover:text-amber-300'
                              }`} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </GlowCard>
                )}

                {/* Volunteer Assignment */}
                <GlowCard accent={GLOW_COLORS.indigo}>
                  <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                    <User className="w-4 h-4 text-indigo-400" /> Volunteer / Driver
                  </h3>

                  {selected.volunteers ? (
                    <div>
                      <button
                        onClick={() => setProfileVolunteerId(selected.volunteers.id)}
                        className="flex items-center gap-3 mb-1 w-full text-left rounded-xl hover:bg-white/5 -mx-2 px-2 py-1.5 transition-colors"
                        title="View volunteer profile"
                      >
                        <div className="relative w-10 h-10 bg-indigo-500/20 rounded-full flex items-center justify-center text-indigo-300 font-bold text-lg overflow-hidden shrink-0">
                          {selected.volunteers.avatar_url
                            ? <Image src={selected.volunteers.avatar_url} alt="" fill className="object-cover" />
                            : selected.volunteers.name[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{selected.volunteers.name}</p>
                          <p className="text-sm text-gray-400">
                            {[selected.volunteers.vehicle, selected.volunteers.plate_no].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </button>
                      {selected.volunteers.phone && (
                        <a href={`tel:${selected.volunteers.phone}`}
                          className="flex items-center gap-1 text-xs text-indigo-400 mt-0.5 mb-3 hover:underline">
                          <Phone className="w-3 h-3" /> {selected.volunteers.phone}
                        </a>
                      )}

                      {/* Allow re-assigning volunteer */}
                      {selected.status !== 'delivered' && (
                        <div>
                          <p className="text-xs text-gray-400 mb-1.5">Re-assign to a different volunteer:</p>
                          <select
                            onChange={e => e.target.value && assignVolunteer(selected.id, e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-150"
                            defaultValue=""
                          >
                            <option value="" disabled className="bg-gray-900">Change volunteer...</option>
                            {volunteers.filter(v => v.is_available && v.id !== selected.volunteers?.id).map(v => (
                              <option key={v.id} value={v.id} className="bg-gray-900">{v.name} — {v.vehicle || 'No vehicle'}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mb-3 text-sm">
                        <User className="w-4 h-4 shrink-0" />
                        <span>No volunteer assigned. Select one below to start the pickup.</span>
                      </div>
                      <select
                        onChange={e => e.target.value && assignVolunteer(selected.id, e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-150"
                        defaultValue=""
                      >
                        <option value="" disabled className="bg-gray-900">Assign a volunteer...</option>
                        {volunteers.filter(v => v.is_available).map(v => (
                          <option key={v.id} value={v.id} className="bg-gray-900">{v.name} — {v.vehicle || 'No vehicle'}</option>
                        ))}
                        {volunteers.filter(v => v.is_available).length === 0 && (
                          <option disabled className="bg-gray-900">No volunteers available right now</option>
                        )}
                      </select>
                      {assigningVolunteer === selected.id && (
                        <div className="flex items-center gap-2 mt-2 text-sm text-gray-400">
                          <div className="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                          Assigning volunteer...
                        </div>
                      )}

                      {volunteers.length === 0 && (
                        <p className="text-xs text-gray-500 mt-2">
                          No volunteers registered yet.{' '}
                          <a href="/ngo/volunteers" className="text-indigo-400 hover:underline">Add volunteers →</a>
                        </p>
                      )}
                    </div>
                  )}
                </GlowCard>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center h-64 text-gray-400">
                <Truck className="w-12 h-12 mb-3 opacity-30" />
                <p>Select a pickup to view details</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <VolunteerProfileModal
        volunteerId={profileVolunteerId}
        onClose={() => setProfileVolunteerId(null)}
        onChange={fetchData}
      />
    </div>
  );
}
