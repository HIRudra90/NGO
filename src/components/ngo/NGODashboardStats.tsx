// @ts-nocheck
'use client';
import { useState } from 'react';
import Image from 'next/image';
import {
  Package, Truck, CheckCircle2, Users, MapPin, Clock, User, Phone,
  Calendar, Star, FileText, Building2, Trophy
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import GlowStatCard from '@/components/ngo/GlowStatCard';
import GlowModal from '@/components/ngo/GlowModal';
import GlowBadge from '@/components/ngo/GlowBadge';
import { GLOW_COLORS } from '@/components/ngo/glowTheme';
import FoodIcon from '@/components/shared/FoodIcon';
import VolunteerProfileModal from '@/components/ngo/VolunteerProfileModal';
import RankChart, { Stars, RankEntry } from '@/components/shared/RankChart';

const STEP_LABELS: Record<string, string> = {
  assigned: 'Assigned', en_route: 'En Route', arrived: 'Arrived',
  collected: 'Collected', delivered: 'Delivered',
};
const STATUS_HEX: Record<string, string> = {
  assigned: '#3b82f6', en_route: '#f59e0b',
  arrived: '#f97316', collected: '#8b5cf6',
  delivered: '#22c55e',
};

type CardKey = 'nearby' | 'rank' | 'completed' | 'volunteers';
type DetailKind = 'nearby' | 'active' | 'completed';

interface Props {
  stats: { nearbyAvailable: number; activePickups: number; completed: number; volunteers: number; availableVolunteers: number };
  nearbyDonations: any[];
  activePickups: any[];
  recentCompleted: any[];
  volunteers: any[];
  rankData?: {
    myRank: number;
    myAvgRating: number;
    allNgos: RankEntry[];
    myId: string;
  };
  completedWithRatings?: Array<{
    id: string;
    food_name: string;
    category: string;
    quantity_kg: number;
    delivered_at: string;
    volunteer_name: string;
    volunteer_rating: number | null;
  }>;
}

function ListRow({ left, title, subtitle, right, onClick }: { left?: React.ReactNode; title: string; subtitle: string; right: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 bg-white/5 hover:bg-white/10 rounded-xl px-3.5 py-2.5 transition-colors text-left"
    >
      {left}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate">{title}</p>
        <p className="text-xs text-gray-400 truncate">{subtitle}</p>
      </div>
      <div className="shrink-0">{right}</div>
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{children}</h4>;
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <span className="text-gray-500 mt-0.5 shrink-0">{icon}</span>
      <span className="text-gray-400 shrink-0">{label}:</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function fmtDate(d: string | null | undefined) {
  if (!d) return null;
  return format(new Date(d), 'MMM d, yyyy · h:mm a');
}

/** Full detail view for a single donation/pickup, opened from any of the dashboard list popups. */
function DonationDetail({ kind, item }: { kind: DetailKind; item: any }) {
  const donation = kind === 'nearby' ? item : item.donations;
  const pickup = kind === 'nearby' ? null : item;
  const volunteer = pickup?.volunteers;
  const donor = donation?.donors;

  const photoUrl = donation?.photo_urls?.[0];

  const timeline = [
    donation?.created_at && { icon: <Calendar className="w-3.5 h-3.5" />, label: 'Posted', value: fmtDate(donation.created_at) },
    pickup?.created_at && { icon: <Truck className="w-3.5 h-3.5" />, label: 'Accepted', value: fmtDate(pickup.created_at) },
    pickup?.pickup_at && { icon: <Clock className="w-3.5 h-3.5" />, label: 'Picked Up', value: fmtDate(pickup.pickup_at) },
    pickup?.delivered_at && { icon: <CheckCircle2 className="w-3.5 h-3.5" />, label: 'Delivered', value: fmtDate(pickup.delivered_at) },
    !pickup?.delivered_at && donation?.expires_at && { icon: <Clock className="w-3.5 h-3.5" />, label: 'Expires', value: formatDistanceToNow(new Date(donation.expires_at), { addSuffix: true }) },
  ].filter(Boolean) as { icon: React.ReactNode; label: string; value: string }[];

  const ratingItems = [
    pickup?.rating != null && { label: 'Donor → NGO', value: pickup.rating },
    pickup?.food_rating != null && { label: 'Food / Donor Rating', value: pickup.food_rating },
    pickup?.volunteer_rating != null && { label: 'Volunteer / NGO Rating', value: pickup.volunteer_rating },
  ].filter(Boolean) as { label: string; value: number }[];

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <div className="relative rounded-xl overflow-hidden bg-white/5 w-24 h-24 shrink-0 flex items-center justify-center">
          {photoUrl ? (
            <Image src={photoUrl} alt="" fill className="object-cover" />
          ) : (
            <FoodIcon category={donation?.category || 'other'} size={40} rounded="" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-bold text-base truncate">{donation?.food_name || 'Donation'}</h3>
            {donation?.is_urgent && <span className="text-xs font-semibold bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-full shrink-0">URGENT</span>}
            {pickup?.status && (
              <GlowBadge color={STATUS_HEX[pickup.status] ?? '#9ca3af'} className="shrink-0">
                {STEP_LABELS[pickup.status] ?? pickup.status}
              </GlowBadge>
            )}
          </div>
          {donation?.description && <p className="text-xs text-gray-400 mt-1 line-clamp-2">{donation.description}</p>}
          <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
            <span className="text-xs font-semibold bg-white/10 px-2 py-0.5 rounded-full">{donation?.quantity_kg ?? 0} kg</span>
            <span className="text-xs font-semibold bg-white/10 px-2 py-0.5 rounded-full capitalize">{donation?.category || 'other'}</span>
            {donation?.quantity_pax ? <span className="text-xs font-semibold bg-white/10 px-2 py-0.5 rounded-full">~{donation.quantity_pax} people</span> : null}
          </div>
        </div>
      </div>

      <div className="space-y-1.5 bg-white/5 rounded-xl p-3">
        <DetailRow icon={<Building2 className="w-3.5 h-3.5" />} label="Donor" value={`${donor?.org_name || 'Unknown'}${donor?.org_type ? ` (${donor.org_type})` : ''}`} />
        {(donation?.pickup_address || donor?.address) && (
          <DetailRow icon={<MapPin className="w-3.5 h-3.5" />} label="Address" value={donation?.pickup_address || donor?.address} />
        )}
        {volunteer && (
          <DetailRow
            icon={<User className="w-3.5 h-3.5" />}
            label="Volunteer"
            value={`${volunteer.name}${volunteer.phone ? ` · ${volunteer.phone}` : ''}${volunteer.vehicle ? ` · ${volunteer.vehicle}` : ''}`}
          />
        )}
        {pickup?.notes && <DetailRow icon={<FileText className="w-3.5 h-3.5" />} label="Notes" value={pickup.notes} />}
      </div>

      {timeline.length > 0 && (
        <div className="bg-white/5 rounded-xl p-3">
          <SectionLabel>Timeline</SectionLabel>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {timeline.map((t, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs">
                <span className="text-gray-500">{t.icon}</span>
                <span className="text-gray-400">{t.label}:</span>
                <span className="font-medium">{t.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {ratingItems.length > 0 && (
        <div className="bg-white/5 rounded-xl p-3">
          <SectionLabel>Ratings</SectionLabel>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {ratingItems.map((r, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs">
                <span className="text-gray-400">{r.label}:</span>
                <Stars rating={r.value} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function NGODashboardStats({ stats, nearbyDonations, activePickups, recentCompleted, volunteers, rankData, completedWithRatings }: Props) {
  const [expanded, setExpanded] = useState<CardKey | null>(null);
  const [profileVolunteerId, setProfileVolunteerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ kind: DetailKind; item: any } | null>(null);

  const titles: Record<CardKey, string> = {
    nearby: 'Available Nearby',
    rank: 'NGO Rankings',
    completed: 'Completed Pickups',
    volunteers: 'Volunteers',
  };
  const icons: Record<CardKey, React.ReactNode> = {
    nearby: <Package className="w-5 h-5 text-green-400" />,
    rank: <Trophy className="w-5 h-5 text-amber-400" />,
    completed: <CheckCircle2 className="w-5 h-5 text-blue-400" />,
    volunteers: <Users className="w-5 h-5 text-purple-400" />,
  };

  const totalKgNearby = nearbyDonations.reduce((s, d) => s + (d.quantity_kg || 0), 0);

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <GlowStatCard title="Available Nearby" value={stats.nearbyAvailable} icon={Package} color={GLOW_COLORS.green} onClick={() => setExpanded('nearby')} active={expanded === 'nearby'} />
        <GlowStatCard title="Your Rank" value={rankData ? `#${rankData.myRank}` : '--'} icon={Trophy} color="#f59e0b" onClick={() => setExpanded('rank')} active={expanded === 'rank'} />
        <GlowStatCard title="Completed" value={stats.completed} icon={CheckCircle2} color={GLOW_COLORS.blue} onClick={() => setExpanded('completed')} active={expanded === 'completed'} />
        <GlowStatCard
          title="Volunteers"
          value={`${stats.availableVolunteers}/${stats.volunteers}`}
          sub="available / total"
          icon={Users}
          color={GLOW_COLORS.purple}
          onClick={() => setExpanded('volunteers')}
          active={expanded === 'volunteers'}
        />
      </div>

      <GlowModal open={expanded !== null} onClose={() => setExpanded(null)} title={expanded ? titles[expanded] : ''} icon={expanded ? icons[expanded] : null} maxWidth="max-w-2xl">
        {expanded === 'nearby' && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-green-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-green-400">{nearbyDonations.length}</p>
                <p className="text-xs text-green-300/70 mt-0.5">Donations Available</p>
              </div>
              <div className="bg-blue-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-blue-400">{totalKgNearby.toFixed(0)} kg</p>
                <p className="text-xs text-blue-300/70 mt-0.5">Total Weight</p>
              </div>
            </div>

            {nearbyDonations.length > 0 ? (
              <>
                <SectionLabel>Available Donations</SectionLabel>
                <div className="space-y-1.5">
                  {nearbyDonations.map(d => (
                    <ListRow
                      key={d.id}
                      onClick={() => setDetail({ kind: 'nearby', item: d })}
                      left={<FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={36} />}
                      title={d.food_name}
                      subtitle={`${d.donors?.org_name || 'Donor'} · ${d.quantity_kg} kg · expires ${formatDistanceToNow(new Date(d.expires_at), { addSuffix: true })}`}
                      right={d.is_urgent ? (
                        <GlowBadge color={GLOW_COLORS.red}>URGENT</GlowBadge>
                      ) : (
                        <span className="text-xs text-gray-400 capitalize">{d.category}</span>
                      )}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No donations available nearby right now.</p>
            )}
          </>
        )}

        {expanded === 'rank' && (
          <>
            {rankData ? (
              <>
                {/* My rank header */}
                <div className="rounded-xl p-4 mb-4" style={{ background: 'rgba(245,158,11,0.12)' }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-3xl font-bold text-amber-400">#{rankData.myRank}</p>
                      <p className="text-xs text-amber-300/70 mt-0.5">Your Rank</p>
                    </div>
                    <div className="text-right">
                      <Stars rating={rankData.myAvgRating} size={16} />
                      <p className="text-xs text-amber-300/70 mt-1">Volunteer Average Rating</p>
                    </div>
                  </div>
                </div>

                {/* Leaderboard */}
                <SectionLabel>NGO Leaderboard</SectionLabel>
                <RankChart
                  entries={rankData.allNgos}
                  highlightId={rankData.myId}
                  type="ngo"
                  theme="dark"
                />

                {/* Individual completed donation ratings */}
                {completedWithRatings && completedWithRatings.length > 0 && (
                  <div className="mt-5">
                    <SectionLabel>Completed Pickups & Volunteer Ratings</SectionLabel>
                    <div className="space-y-1.5">
                      {completedWithRatings.map(p => (
                        <ListRow
                          key={p.id}
                          left={<FoodIcon category={p.category} size={36} />}
                          title={p.food_name}
                          subtitle={`Volunteer: ${p.volunteer_name} · ${p.delivered_at ? format(new Date(p.delivered_at), 'dd MMM yyyy') : 'Delivered'}`}
                          right={
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold whitespace-nowrap">{p.quantity_kg} kg</span>
                              {p.volunteer_rating != null ? (
                                <Stars rating={p.volunteer_rating} size={12} />
                              ) : (
                                <span className="text-xs text-gray-500">No rating</span>
                              )}
                            </div>
                          }
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-gray-400">NGO ranking data is not available yet.</p>
            )}
          </>
        )}

        {expanded === 'completed' && (
          <>
            <div className="bg-blue-500/10 rounded-xl p-4 mb-5">
              <p className="text-2xl font-bold text-blue-400">{stats.completed}</p>
              <p className="text-xs text-blue-300/70 mt-0.5">Total Pickups Delivered</p>
            </div>

            {recentCompleted.length > 0 ? (
              <>
                <SectionLabel>Recently Completed</SectionLabel>
                <div className="space-y-1.5">
                  {recentCompleted.map(p => (
                    <ListRow
                      key={p.id}
                      onClick={() => setDetail({ kind: 'completed', item: p })}
                      left={<FoodIcon category={p.donations?.category || 'other'} photoUrl={p.donations?.photo_urls?.[0]} size={36} />}
                      title={p.donations?.food_name || 'Donation'}
                      subtitle={`${p.donations?.donors?.org_name || 'Donor'} · ${formatDistanceToNow(new Date(p.delivered_at || p.created_at), { addSuffix: true })}`}
                      right={<span className="text-sm font-semibold whitespace-nowrap">{p.donations?.quantity_kg ?? 0} kg</span>}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No completed pickups yet.</p>
            )}
          </>
        )}

        {expanded === 'volunteers' && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-green-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-green-400">{stats.availableVolunteers}</p>
                <p className="text-xs text-green-300/70 mt-0.5">Available Now</p>
              </div>
              <div className="bg-purple-500/10 rounded-xl p-4">
                <p className="text-2xl font-bold text-purple-400">{stats.volunteers}</p>
                <p className="text-xs text-purple-300/70 mt-0.5">Total Volunteers</p>
              </div>
            </div>

            {volunteers.length > 0 ? (
              <>
                <SectionLabel>All Volunteers</SectionLabel>
                <div className="space-y-1.5">
                  {volunteers.map(v => (
                    <button
                      key={v.id}
                      onClick={() => setProfileVolunteerId(v.id)}
                      className="w-full flex items-center gap-3 bg-white/5 hover:bg-white/10 rounded-xl px-3.5 py-2.5 transition-colors text-left"
                    >
                      <div className="relative w-9 h-9 rounded-full bg-blue-500/10 border border-white/10 flex items-center justify-center text-sm font-bold text-blue-400 overflow-hidden shrink-0">
                        {v.avatar_url ? <Image src={v.avatar_url} alt="" fill className="object-cover" /> : v.name?.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{v.name}</p>
                        <p className="text-xs text-gray-400 truncate flex items-center gap-1">
                          {v.vehicle && <span>{v.vehicle}</span>}
                          {v.phone && <span className="flex items-center gap-0.5"><Phone className="w-3 h-3" />{v.phone}</span>}
                          {!v.vehicle && !v.phone && <span>No details added</span>}
                        </p>
                      </div>
                      <GlowBadge color={v.is_available ? GLOW_COLORS.green : '#6b7280'} className="shrink-0">
                        {v.is_available ? 'Available' : 'Busy'}
                      </GlowBadge>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No volunteers added yet.</p>
            )}
          </>
        )}
      </GlowModal>

      {/* Nested detail popup — opens on top of the list popup when a food item is clicked */}
      <GlowModal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={(detail?.kind === 'nearby' ? detail.item : detail?.item?.donations)?.food_name || 'Donation Details'}
        icon={<Package className="w-5 h-5 text-gray-300" />}
        maxWidth="max-w-lg"
        compact
      >
        {detail && <DonationDetail kind={detail.kind} item={detail.item} />}
      </GlowModal>

      <VolunteerProfileModal
        volunteerId={profileVolunteerId}
        onClose={() => setProfileVolunteerId(null)}
      />
    </>
  );
}
