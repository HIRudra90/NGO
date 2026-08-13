// @ts-nocheck
'use client';
import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Clock, MapPin, User, RefreshCw, ChevronRight, Star } from 'lucide-react';
import { UrgentBadge } from '@/components/shared/StatusBadge';
import FoodIcon from '@/components/shared/FoodIcon';
import { createClient } from '@/lib/supabase/client';
import { notifyDonorForDonation, archiveDonationNotifications } from '@/lib/notify';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import GlowCard from './GlowCard';
import GlowButton from './GlowButton';
import GlowBadge from './GlowBadge';
import { GLOW_COLORS } from './glowTheme';

const LiveMap = dynamic(() => import('@/components/map/LiveMap'), { ssr: false });

interface NGODashboardClientProps {
  nearbyDonations: any[];
  activePickups: any[];
  ngoId: string;
  ngoName?: string;
}

const PICKUP_STEPS = ['assigned', 'en_route', 'arrived', 'collected', 'delivered'] as const;

const STEP_LABELS: Record<string, string> = {
  assigned:  'Assigned',
  en_route:  'On the Way',
  arrived:   'Arrived',
  collected: 'Collected',
  delivered: 'Delivered',
};

const NEXT_ACTION_LABEL: Record<string, string> = {
  assigned:  'Start Journey',
  en_route:  'Mark Arrived',
  arrived:   'Mark Collected',
  collected: 'Mark Delivered',
};

const STATUS_HEX: Record<string, string> = {
  assigned:  '#3b82f6',
  en_route:  '#f59e0b',
  arrived:   '#f97316',
  collected: '#8b5cf6',
  delivered: '#22c55e',
};

function nextStatus(current: string): string | null {
  const idx = PICKUP_STEPS.indexOf(current as any);
  if (idx < 0 || idx >= PICKUP_STEPS.length - 1) return null;
  return PICKUP_STEPS[idx + 1];
}

export default function NGODashboardClient({
  nearbyDonations,
  activePickups: initialPickups,
  ngoId,
  ngoName = 'An NGO',
}: NGODashboardClientProps) {
  const [selectedDonation, setSelectedDonation] = useState<any | null>(null);
  const [pickups, setPickups] = useState(initialPickups);
  const [accepting, setAccepting] = useState(false);
  const [updatingPickup, setUpdatingPickup] = useState<string | null>(null);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [pendingRatings, setPendingRatings] = useState<any[]>([]);
  const [submittingRating, setSubmittingRating] = useState<string | null>(null);
  const [hoverRating, setHoverRating] = useState<{ id: string; n: number } | null>(null);

  // Volunteers list for manual assignment (used by the map popup's "Choose volunteer" dropdown), kept fresh in real-time
  useEffect(() => {
    if (!ngoId) return;
    const supabase = createClient();
    const loadVolunteers = () =>
      supabase.from('volunteers').select('id, name, phone, vehicle, is_available').eq('ngo_id', ngoId).order('name')
        .then(({ data }) => setVolunteers(data || []));
    loadVolunteers();
    const channel = supabase
      .channel('dashboard-volunteers-' + ngoId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteers', filter: `ngo_id=eq.${ngoId}` }, loadVolunteers)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [ngoId]);

  // Real-time subscription: refresh pickups whenever table changes
  useEffect(() => {
    if (!ngoId) return;
    const supabase = createClient();
    const channel = supabase
      .channel('dashboard-pickups-' + ngoId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pickups', filter: `ngo_id=eq.${ngoId}` },
        () => { refreshPickups(); fetchPendingRatings(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [ngoId]);

  // Pending ratings (delivered, not yet rated) — kept in its own query so it
  // doesn't get wiped out by refreshPickups(), which only fetches active statuses.
  useEffect(() => {
    fetchPendingRatings();
  }, [ngoId]);

  const fetchPendingRatings = useCallback(async () => {
    if (!ngoId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('pickups')
      .select('id, status, donation_id, delivered_at, donations(food_name, quantity_kg, photo_urls, donors(org_name))')
      .eq('ngo_id', ngoId)
      .eq('status', 'delivered')
      .is('food_rating', null)
      .order('delivered_at', { ascending: false })
      .limit(10);
    if (data) setPendingRatings(data);
  }, [ngoId]);

  async function submitFoodRating(pickup: any, stars: number) {
    setSubmittingRating(pickup.id);
    const supabase = createClient();
    try {
      const { submitPickupDonorRating } = await import('@/lib/ratings');
      await submitPickupDonorRating(supabase, pickup.id, stars);
      toast.success(`Thanks! Rated ${stars}/5 — this also counts as the donor's rating.`);
      setPendingRatings(prev => prev.filter(p => p.id !== pickup.id));
    } catch (err: any) {
      toast.error('Failed to submit rating: ' + (err?.message || 'Unknown error'));
    }
    setSubmittingRating(null);
  }

  const refreshPickups = useCallback(async () => {
    if (!ngoId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('pickups')
      .select('id, status, volunteer_id, donation_id, created_at, donations(food_name, quantity_kg, pickup_address, expires_at, is_urgent), volunteers(name, phone, avatar_url)')
      .eq('ngo_id', ngoId)
      .in('status', ['assigned', 'en_route', 'arrived', 'collected'])
      .order('created_at', { ascending: false });
    if (data) setPickups(data);
  }, [ngoId]);

  // Accept a donation directly from the map popup. volunteerId is null when "Auto-assign" was chosen.
  const acceptDonationDirect = useCallback(async (donationId: string, volunteerId: string | null) => {
    if (!ngoId) {
      toast.error('NGO profile not found. Please refresh the page.');
      return;
    }

    setAccepting(true);
    const supabase = createClient();

    let assignedVol: { id: string; name: string; phone?: string | null; vehicle?: string | null } | null = null;

    if (volunteerId) {
      assignedVol = volunteers.find(v => v.id === volunteerId) ?? null;
    } else {
      // Auto-assign: find an available volunteer for this NGO
      const { data: availableVols } = await supabase
        .from('volunteers')
        .select('id, name, phone, vehicle')
        .eq('ngo_id', ngoId)
        .eq('is_available', true)
        .limit(1);
      assignedVol = availableVols?.[0] ?? null;
    }

    const { error: pickupError } = await supabase.from('pickups').insert({
      donation_id: donationId,
      ngo_id: ngoId,
      volunteer_id: assignedVol?.id ?? null,
      status: 'assigned',
    });

    if (pickupError) {
      toast.error('Failed to accept donation: ' + pickupError.message);
      setAccepting(false);
      return;
    }

    await supabase.from('donations').update({ status: 'accepted' }).eq('id', donationId);
    await archiveDonationNotifications(supabase, donationId); // no longer available — stop showing "new donation" pings for it

    if (assignedVol) {
      await supabase.from('volunteers').update({ is_available: false }).eq('id', assignedVol.id);
      toast.success(
        volunteerId
          ? `Accepted! Assigned to: ${assignedVol.name}`
          : `Accepted! Auto-assigned to: ${assignedVol.name}`
      );
    } else {
      toast.success('Donation accepted! Go to Pickups to assign a volunteer.');
    }

    await notifyDonorForDonation(
      supabase, donationId, 'pickup_accepted',
      'Your donation was accepted!',
      assignedVol
        ? `${ngoName} accepted your donation. Volunteer ${assignedVol.name} (${assignedVol.vehicle || 'no vehicle listed'}${assignedVol.phone ? ` · ${assignedVol.phone}` : ''}) has been assigned to pick it up.`
        : `${ngoName} accepted your donation and will assign a volunteer soon.`,
      { donation_id: donationId, volunteer_id: assignedVol?.id ?? null, volunteer_name: assignedVol?.name ?? null }
    );

    setAccepting(false);
    setSelectedDonation(null);
    await refreshPickups();
  }, [ngoId, ngoName, volunteers, refreshPickups]);

  async function advancePickupStatus(pickup: any) {
    const next = nextStatus(pickup.status);
    if (!next) return;

    setUpdatingPickup(pickup.id);
    const supabase = createClient();

    const updates: Record<string, any> = { status: next };
    if (next === 'collected') updates.pickup_at = new Date().toISOString();
    if (next === 'delivered') updates.delivered_at = new Date().toISOString();

    const { error } = await supabase.from('pickups').update(updates).eq('id', pickup.id);

    if (error) {
      toast.error('Failed to update status: ' + error.message);
      setUpdatingPickup(null);
      return;
    }

    const donationId = pickup.donation_id ?? pickup.donations?.id;

    if (next === 'delivered') {
      if (donationId) {
        await supabase.from('donations').update({ status: 'completed' }).eq('id', donationId);
      }
      if (pickup.volunteer_id) {
        await supabase.from('volunteers').update({ is_available: true }).eq('id', pickup.volunteer_id);
      }
      toast.success('Delivery completed! Volunteer is now available again.');
      if (donationId) {
        await notifyDonorForDonation(
          supabase, donationId, 'pickup_completed',
          'Your donation was delivered! 🎉',
          `${ngoName} confirmed delivery. Thank you for reducing food waste!`,
          { donation_id: donationId }
        );
      }
      await fetchPendingRatings();
    } else if (next === 'en_route') {
      toast.success('Volunteer is now on the way!');
      if (donationId) {
        await notifyDonorForDonation(
          supabase, donationId, 'pickup_accepted',
          'Your volunteer is on the way! 🚗',
          pickup.volunteers
            ? `${pickup.volunteers.name} (${ngoName}) is heading to your pickup location now.`
            : `${ngoName}'s volunteer is heading to your pickup location.`,
          { donation_id: donationId }
        );
      }
    } else {
      toast.success(`Status updated: ${STEP_LABELS[next]}`);
    }

    setPickups(prev =>
      prev
        .map(p => p.id === pickup.id ? { ...p, status: next } : p)
        .filter(p => p.status !== 'delivered')
    );
    setUpdatingPickup(null);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* MAP COLUMN — click a pin to view details and accept, right inside the map popup */}
      <div className="lg:col-span-3">
        <GlowCard className="p-4">
          <h2 className="font-semibold mb-3 text-sm">Live Donation Map — click a pin to accept</h2>

          <LiveMap
            donations={nearbyDonations}
            onDonationClick={setSelectedDonation}
            focusDonationId={selectedDonation?.id ?? null}
            volunteers={volunteers}
            onAcceptDonation={acceptDonationDirect}
            height="480px"
            darkMode
          />

          <p className="text-center text-xs text-gray-500 mt-2">
            Click any pin on the map to view details and accept
          </p>
        </GlowCard>
      </div>

      {/* RIGHT PANEL: Active Pickups + Available Donations */}
      <div className="lg:col-span-2 space-y-4">

        {/* Active Pickups with full status tracking */}
        {pickups.length > 0 && (
          <GlowCard className="p-0" accent={GLOW_COLORS.amber}>
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-semibold text-sm">
                Active Pickups
                <GlowBadge color={GLOW_COLORS.amber} className="ml-2">{pickups.length}</GlowBadge>
              </h2>
              <button
                onClick={refreshPickups}
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-white/5 p-2">
              {pickups.map(pickup => {
                const next = nextStatus(pickup.status);
                const statusColor = STATUS_HEX[pickup.status] ?? '#9ca3af';
                return (
                  <div key={pickup.id} className="p-3 rounded-xl hover:bg-white/5 space-y-2">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-sm">
                          {pickup.donations?.food_name}
                          {pickup.donations?.is_urgent && (
                            <span className="ml-2 text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded">URGENT</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400">{pickup.donations?.quantity_kg} kg</div>
                      </div>
                      <GlowBadge color={statusColor}>{STEP_LABELS[pickup.status]}</GlowBadge>
                    </div>

                    {/* Progress bar */}
                    <div className="flex gap-1">
                      {PICKUP_STEPS.slice(0, -1).map((step, i) => {
                        const currentIdx = PICKUP_STEPS.indexOf(pickup.status as any);
                        return (
                          <div
                            key={step}
                            className="h-1 flex-1 rounded-full transition-colors"
                            style={{ background: i <= currentIdx ? GLOW_COLORS.blue : 'rgba(255,255,255,0.1)' }}
                          />
                        );
                      })}
                    </div>

                    {/* Volunteer */}
                    {pickup.volunteers ? (
                      <div className="flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 rounded-lg px-2 py-1">
                        <User className="w-3 h-3 shrink-0" />
                        <span className="font-medium">{pickup.volunteers.name}</span>
                        {pickup.status === 'en_route'  && <span className="text-amber-400 ml-1">• on the way</span>}
                        {pickup.status === 'arrived'   && <span className="text-orange-400 ml-1">• arrived</span>}
                        {pickup.status === 'collected' && <span className="text-indigo-400 ml-1">• collected</span>}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 rounded-lg px-2 py-1">
                        <User className="w-3 h-3 shrink-0" />
                        <span>No volunteer — <a href="/ngo/pickups" className="underline font-medium">assign in Pickups</a></span>
                      </div>
                    )}

                    {/* Address */}
                    {pickup.donations?.pickup_address && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-400">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{pickup.donations.pickup_address}</span>
                      </div>
                    )}

                    {/* Advance status */}
                    {next && (
                      <GlowButton
                        onClick={() => advancePickupStatus(pickup)}
                        disabled={updatingPickup === pickup.id}
                        className="w-full py-2 text-xs"
                        color={GLOW_COLORS.blue}
                      >
                        {updatingPickup === pickup.id ? (
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <ChevronRight className="w-3.5 h-3.5" />
                            {NEXT_ACTION_LABEL[pickup.status]}
                          </>
                        )}
                      </GlowButton>
                    )}
                  </div>
                );
              })}
            </div>
          </GlowCard>
        )}

        {/* Needs Rating — delivered pickups awaiting a food rating. Rating the food also rates the donor. */}
        {pendingRatings.length > 0 && (
          <GlowCard className="p-0" accent={GLOW_COLORS.amber}>
            <div className="px-5 py-4 border-b border-white/10">
              <h2 className="font-semibold text-sm">
                Needs Your Rating
                <GlowBadge color={GLOW_COLORS.amber} className="ml-2">{pendingRatings.length}</GlowBadge>
              </h2>
            </div>
            <div className="divide-y divide-white/5 p-2">
              {pendingRatings.map(pickup => (
                <div key={pickup.id} className="p-3 rounded-xl space-y-2">
                  <div>
                    <div className="font-semibold text-sm">{pickup.donations?.food_name}</div>
                    <div className="text-xs text-gray-400">
                      {pickup.donations?.quantity_kg} kg · from {pickup.donations?.donors?.org_name ?? 'donor'}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">Rate the food — this also sets the donor's rating</p>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button
                        key={n}
                        type="button"
                        disabled={submittingRating === pickup.id}
                        onMouseEnter={() => setHoverRating({ id: pickup.id, n })}
                        onMouseLeave={() => setHoverRating(null)}
                        onClick={() => submitFoodRating(pickup, n)}
                        className="disabled:opacity-50"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            hoverRating?.id === pickup.id && n <= hoverRating.n
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-gray-600 hover:text-amber-300'
                          }`}
                        />
                      </button>
                    ))}
                    {submittingRating === pickup.id && (
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin ml-1" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </GlowCard>
        )}

        {/* Available donations feed */}
        <GlowCard className="p-0" accent={GLOW_COLORS.green}>
          <div className="px-5 py-4 border-b border-white/10">
            <h2 className="font-semibold text-sm">
              Available Donations
              <GlowBadge color={GLOW_COLORS.green} className="ml-2">{nearbyDonations.length}</GlowBadge>
            </h2>
          </div>
          <div className="divide-y divide-white/5 max-h-80 overflow-y-auto">
            {nearbyDonations.map(d => (
              <button
                key={d.id}
                onClick={() => setSelectedDonation(d)}
                className={`w-full flex items-start gap-3 px-5 py-3.5 hover:bg-white/5 transition-colors text-left ${
                  selectedDonation?.id === d.id ? 'bg-white/10 border-l-2 border-blue-500' : ''
                }`}
              >
                <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={32} className="mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold truncate">{d.food_name}</span>
                    {d.is_urgent && <UrgentBadge />}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {d.quantity_kg} kg • expires {formatDistanceToNow(new Date(d.expires_at), { addSuffix: true })}
                  </div>
                </div>
              </button>
            ))}
            {nearbyDonations.length === 0 && (
              <div className="py-10 text-center text-sm text-gray-500">
                No donations available nearby
              </div>
            )}
          </div>
        </GlowCard>
      </div>
    </div>
  );
}
