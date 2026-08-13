// @ts-nocheck
'use client';

import { useEffect, useState } from 'react';
import NextImage from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import {
  ArrowLeft, Package, MapPin, Clock, Users, AlertTriangle,
  Edit3, Trash2, CheckCircle, XCircle, Truck, Image as ImageIcon, Star
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { notifyUser } from '@/lib/notify';
import GlowCard from '@/components/donor/GlowCard';
import GlowBadge from '@/components/donor/GlowBadge';
import ReportButton from '@/components/donor/ReportButton';
import { GLOW_COLORS, STATUS_HEX } from '@/components/donor/glowTheme';

interface DonationDetail {
  id: string;
  food_name: string;
  category: string;
  quantity_kg: number;
  quantity_pax: number | null;
  description: string | null;
  photo_urls: string[] | null;
  pickup_address: string | null;
  pickup_lat: number;
  pickup_lng: number;
  pickup_from: string;
  expires_at: string;
  status: string;
  is_urgent: boolean;
  created_at: string;
  pickups: {
    id: string;
    status: string;
    created_at: string;
    pickup_at: string | null;
    delivered_at: string | null;
    notes: string | null;
    rating: number | null;
    volunteer_rating: number | null;
    ngo_id: string | null;
    ngos: { user_id: string; org_name: string; contact_person: string | null } | null;
    volunteers: { id: string; name: string; phone: string | null; vehicle: string | null } | null;
  }[];
}

const CATEGORY_EMOJI: Record<string, string> = {
  cooked: '🍱', raw: '🥩', bakery: '🥖', vegetables: '🥦',
  fruits: '🍎', dairy: '🥛', canned: '🥫', mixed: '🍽️', other: '📦'
};

const PICKUP_STEPS = ['assigned', 'en_route', 'arrived', 'collected', 'delivered'];

export default function DonationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const [donation, setDonation] = useState<DonationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [hoverVolunteerStar, setHoverVolunteerStar] = useState(0);
  const [submittingVolunteerRating, setSubmittingVolunteerRating] = useState(false);

  useEffect(() => {
    fetchDonation();
    // Real-time updates on pickups
    const channel = supabase
      .channel(`donation-${params.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pickups' }, fetchDonation)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [params.id]);

  async function fetchDonation() {
    const { data, error } = await supabase
      .from('donations')
      .select(`
        *,
        pickups (
          id, status, created_at, pickup_at, delivered_at, notes, rating, volunteer_rating, ngo_id,
          ngos ( user_id, org_name, contact_person ),
          volunteers ( id, name, phone, vehicle )
        )
      `)
      .eq('id', params.id)
      .single();

    if (error) { toast.error('Donation not found'); router.push('/donor/donations'); return; }
    setDonation(data as DonationDetail);
    setLoading(false);
  }

  async function submitVolunteerRating(pickupId: string, stars: number) {
    setSubmittingVolunteerRating(true);
    try {
      const { submitPickupVolunteerRating } = await import('@/lib/ratings');
      await submitPickupVolunteerRating(supabase, pickupId, stars);
      toast.success(`✅ Thanks! You rated the volunteer ${stars}/5 stars`);
      const pickup = donation?.pickups.find(p => p.id === pickupId);
      if (pickup?.ngos?.user_id) {
        await notifyUser(
          supabase, pickup.ngos.user_id, 'ngo_review_received',
          `${pickup.volunteers?.name ?? 'Your volunteer'} received a ${stars}-star rating!`,
          `A donor rated ${pickup.volunteers?.name ?? 'your volunteer'}'s pickup performance ${stars}/5 stars for "${donation?.food_name}".`,
          { donation_id: donation?.id }
        );
      }
      await fetchDonation();
    } catch (err: any) {
      toast.error('Failed to submit rating: ' + (err?.message || 'Unknown error'));
    }
    setSubmittingVolunteerRating(false);
  }

  async function cancelDonation() {
    if (!confirm('Cancel this donation? This cannot be undone.')) return;
    setCancelling(true);
    const { error } = await supabase
      .from('donations')
      .update({ status: 'cancelled' })
      .eq('id', params.id);
    if (error) { toast.error('Failed to cancel'); }
    else { toast.success('Donation cancelled'); fetchDonation(); }
    setCancelling(false);
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-[#4A6958] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!donation) return null;

  const pickup = donation.pickups?.[0];
  const stepIndex = pickup ? PICKUP_STEPS.indexOf(pickup.status) : -1;
  const isExpired = new Date(donation.expires_at) < new Date();
  const canCancel = ['available', 'accepted'].includes(donation.status);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/donor/donations" className="p-2 hover:bg-white/10 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-400" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">
            {CATEGORY_EMOJI[donation.category]} {donation.food_name}
          </h1>
          <p className="text-sm text-gray-400">Donation ID: {donation.id.slice(0, 8)}...</p>
        </div>
        <GlowBadge color={STATUS_HEX[donation.status] ?? '#9ca3af'} className="px-3 py-1 text-sm">
          {donation.status.replace('_', ' ')}
        </GlowBadge>
        {donation.is_urgent && (
          <span className="flex items-center gap-1 px-2 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded-full text-xs font-medium animate-pulse">
            <AlertTriangle className="w-3 h-3" /> URGENT
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Food Details Card */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <GlowCard className="p-6">
              <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
                <Package className="w-5 h-5" style={{ color: GLOW_COLORS.indigo }} /> Food Details
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-400 mb-1">Category</p>
                  <p className="font-medium capitalize text-white">{donation.category}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1">Quantity</p>
                  <p className="font-medium text-white">{donation.quantity_kg} kg
                    {donation.quantity_pax ? ` · ${donation.quantity_pax} pax` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1">Pickup From</p>
                  <p className="font-medium text-white">{format(new Date(donation.pickup_from), 'dd MMM yyyy, h:mm a')}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1">Expires At</p>
                  <p className={`font-medium ${isExpired ? 'text-red-400' : 'text-white'}`}>
                    {format(new Date(donation.expires_at), 'dd MMM yyyy, h:mm a')}
                  </p>
                </div>
                {donation.description && (
                  <div className="col-span-2">
                    <p className="text-xs text-gray-400 mb-1">Description</p>
                    <p className="text-gray-300">{donation.description}</p>
                  </div>
                )}
              </div>
            </GlowCard>
          </motion.div>

          {/* Photos */}
          {donation.photo_urls && donation.photo_urls.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <GlowCard className="p-6">
                <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" style={{ color: GLOW_COLORS.indigo }} /> Photos
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {donation.photo_urls.map((url, i) => (
                    <div key={i} className="relative h-28">
                      <NextImage src={url} alt={`Food photo ${i + 1}`} fill
                        className="object-cover rounded-xl border border-white/10" />
                    </div>
                  ))}
                </div>
              </GlowCard>
            </motion.div>
          )}

          {/* Pickup Tracking */}
          {pickup && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <GlowCard className="p-6">
                <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <Truck className="w-5 h-5" style={{ color: GLOW_COLORS.indigo }} /> Pickup Tracking
                </h2>
                {/* Progress bar */}
                <div className="relative mb-6">
                  <div className="flex justify-between mb-2">
                    {PICKUP_STEPS.map((step, i) => (
                      <div key={step} className="flex flex-col items-center gap-1 flex-1">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-sm border-2 transition-all ${
                            i <= stepIndex ? 'text-white' : 'border-white/15 text-gray-500'
                          }`}
                          style={i <= stepIndex ? {
                            background: GLOW_COLORS.indigo,
                            borderColor: GLOW_COLORS.indigo,
                            boxShadow: `0 0 12px ${GLOW_COLORS.indigo}99`,
                          } : undefined}
                        >
                          {i < stepIndex ? <CheckCircle className="w-4 h-4" /> : i + 1}
                        </div>
                        <span
                          className={`text-[10px] text-center capitalize leading-tight ${i <= stepIndex ? 'font-medium' : 'text-gray-500'}`}
                          style={i <= stepIndex ? { color: GLOW_COLORS.green } : undefined}
                        >
                          {step.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="absolute top-3.5 left-6 right-6 h-0.5 bg-white/10 -z-10">
                    <div className="h-full transition-all duration-700"
                      style={{ width: `${(stepIndex / (PICKUP_STEPS.length - 1)) * 100}%`, background: GLOW_COLORS.indigo }} />
                  </div>
                </div>

                {/* NGO & Volunteer info */}
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                  {pickup.ngos && (
                    <div>
                      <p className="text-xs text-gray-400 mb-1">NGO</p>
                      <p className="font-medium text-white">{pickup.ngos.org_name}</p>
                      {pickup.ngos.contact_person && <p className="text-sm text-gray-400">{pickup.ngos.contact_person}</p>}
                      {pickup.ngo_id && (
                        <div className="mt-1.5">
                          <ReportButton targets={[{ type: 'ngo', id: pickup.ngo_id, label: pickup.ngos.org_name }]} buttonLabel="Report NGO" />
                        </div>
                      )}
                    </div>
                  )}
                  {pickup.volunteers && (
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Driver</p>
                      <p className="font-medium text-white">{pickup.volunteers.name}</p>
                      <p className="text-sm text-gray-400">{pickup.volunteers.vehicle} · {pickup.volunteers.phone}</p>
                    </div>
                  )}
                  {pickup.pickup_at && (
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Picked Up</p>
                      <p className="font-medium text-white">{format(new Date(pickup.pickup_at), 'dd MMM, h:mm a')}</p>
                    </div>
                  )}
                  {pickup.delivered_at && (
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Delivered</p>
                      <p className="font-medium text-white">{format(new Date(pickup.delivered_at), 'dd MMM, h:mm a')}</p>
                    </div>
                  )}
                </div>

                {/* Volunteer rating — this is the only rating a donor gives; it also determines the NGO's overall rating */}
                {pickup.status === 'delivered' && pickup.volunteers && (
                  <div className="mt-4 pt-4 border-t border-white/10">
                    {pickup.volunteer_rating ? (
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Your Rating for {pickup.volunteers.name}</p>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map(n => (
                            <Star key={n} className={`w-5 h-5 ${n <= pickup.volunteer_rating! ? 'fill-amber-400 text-amber-400' : 'text-gray-600'}`} />
                          ))}
                          <span className="text-sm text-gray-400 ml-1">({pickup.volunteer_rating}/5)</span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-medium text-gray-300 mb-2">Rate the volunteer: {pickup.volunteers.name}</p>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map(n => (
                              <button
                                key={n}
                                type="button"
                                disabled={submittingVolunteerRating}
                                onMouseEnter={() => setHoverVolunteerStar(n)}
                                onMouseLeave={() => setHoverVolunteerStar(0)}
                                onClick={() => submitVolunteerRating(pickup.id, n)}
                                className="disabled:opacity-50"
                              >
                                <Star className={`w-7 h-7 transition-colors ${
                                  n <= hoverVolunteerStar ? 'fill-amber-400 text-amber-400' : 'text-gray-600 hover:text-amber-200'
                                }`} />
                              </button>
                            ))}
                          </div>
                          {submittingVolunteerRating && (
                            <div className="w-4 h-4 border-2 border-[#4A6958] border-t-transparent rounded-full animate-spin" />
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">How was {pickup.volunteers.name}&apos;s pickup performance?</p>
                      </div>
                    )}
                  </div>
                )}
              </GlowCard>
            </motion.div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Location */}
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}>
            <GlowCard className="p-5">
              <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4" style={{ color: GLOW_COLORS.indigo }} /> Pickup Location
              </h3>
              <p className="text-sm text-gray-400 mb-3">{donation.pickup_address || 'See map for location'}</p>
              <a href={`https://maps.google.com/?q=${donation.pickup_lat},${donation.pickup_lng}`}
                target="_blank" rel="noopener noreferrer"
                className="block w-full text-center py-2 text-sm bg-white/5 hover:bg-white/10 rounded-lg text-gray-300 transition-colors">
                Open in Google Maps ↗
              </a>
            </GlowCard>
          </motion.div>

          {/* Timeline */}
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            <GlowCard className="p-5">
              <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4" style={{ color: GLOW_COLORS.indigo }} /> Timeline
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Posted</span>
                  <span className="text-white">{format(new Date(donation.created_at), 'dd MMM, h:mm a')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Pickup from</span>
                  <span className="text-white">{format(new Date(donation.pickup_from), 'dd MMM, h:mm a')}</span>
                </div>
                <div className={`flex justify-between ${isExpired ? 'text-red-400' : ''}`}>
                  <span className="text-gray-400">Expires</span>
                  <span className={isExpired ? 'text-red-400' : 'text-white'}>{format(new Date(donation.expires_at), 'dd MMM, h:mm a')}</span>
                </div>
              </div>
            </GlowCard>
          </motion.div>

          {/* Actions */}
          {canCancel && (
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
              <button onClick={cancelDonation} disabled={cancelling}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl text-sm font-medium transition-colors disabled:opacity-50">
                {cancelling ? <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" /> : <XCircle className="w-4 h-4" />}
                Cancel Donation
              </button>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
