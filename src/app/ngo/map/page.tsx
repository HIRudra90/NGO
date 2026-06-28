// @ts-nocheck
'use client';
import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { notifyDonorForDonation, archiveDonationNotifications } from '@/lib/notify';
import { Donation } from '@/types/database';
import { UrgentBadge } from '@/components/shared/StatusBadge';
import FoodIcon from '@/components/shared/FoodIcon';
import { formatDistanceToNow } from 'date-fns';
import { Search, RefreshCw, List, MapIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { GLOW_BG, GLOW_COLORS } from '@/components/ngo/glowTheme';

const LiveMap = dynamic(() => import('@/components/map/LiveMap'), { ssr: false });

const categories = ['all', 'cooked', 'raw', 'bakery', 'vegetables', 'fruits', 'dairy', 'canned', 'mixed', 'other'];

function NGOMapView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkDonationId = searchParams.get('donationId');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [filtered, setFiltered] = useState<Donation[]>([]);
  const [selected, setSelected] = useState<Donation | null>(null);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [ngoId, setNgoId] = useState<string | null>(null);
  const [ngoName, setNgoName] = useState<string>('An NGO');
  const [volunteers, setVolunteers] = useState<any[]>([]);
  // Below `md` the list and map can't fit side by side without crushing both — show exactly
  // one at a time via this toggle (defaulting to the map, the primary NGO workflow surface).
  const [mobileView, setMobileView] = useState<'list' | 'map'>('map');

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    let data = donations;
    if (category !== 'all') data = data.filter(d => d.category === category);
    if (search) data = data.filter(d =>
      d.food_name.toLowerCase().includes(search.toLowerCase()) ||
      d.pickup_address?.toLowerCase().includes(search.toLowerCase())
    );
    setFiltered(data);
  }, [donations, category, search]);

  async function loadData() {
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: ngo } = await supabase.from('ngos').select('id, org_name').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    setNgoId(ngo?.id || null);
    setNgoName(ngo?.org_name || 'An NGO');

    const { data } = await supabase
      .from('donations')
      .select('*, donors(org_name)')
      .eq('status', 'available')
      .gt('expires_at', new Date().toISOString())
      .order('is_urgent', { ascending: false })
      .order('expires_at', { ascending: true });

    setDonations(data || []);
    setLoading(false);
  }

  // Deep-link from a "New donation available" notification (or a refresh of this page's own URL)
  useEffect(() => {
    if (!deepLinkDonationId || donations.length === 0) return;
    if (selected?.id === deepLinkDonationId) return; // already showing it
    const match = donations.find(d => d.id === deepLinkDonationId);
    if (match) {
      setSelected(match);
    } else {
      toast.error('That donation is no longer available.');
    }
  }, [deepLinkDonationId, donations]);

  // Single source of truth for "select a donation" — updates state, the map's popup
  // (via focusDonationId below), AND the URL, so every donation effectively has its own shareable view.
  const selectDonation = useCallback((d: Donation) => {
    setSelected(d);
    setMobileView('map'); // jump to the map (no-op on desktop, where both panes are already visible)
    router.replace(`/ngo/map?donationId=${d.id}`, { scroll: false });
  }, [router]);

  // Volunteers list for the map popup's "Choose volunteer" dropdown, kept fresh in real-time
  useEffect(() => {
    if (!ngoId) return;
    const supabase = createClient();
    const loadVolunteers = () =>
      supabase.from('volunteers').select('id, name, phone, vehicle, is_available').eq('ngo_id', ngoId).order('name')
        .then(({ data }) => setVolunteers(data || []));
    loadVolunteers();
    const channel = supabase
      .channel('map-volunteers-' + ngoId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteers', filter: `ngo_id=eq.${ngoId}` }, loadVolunteers)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [ngoId]);

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel('map-donations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donations' }, () => {
        loadData();
        toast('Map updated with new donations');
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Accept a donation directly from the map popup. volunteerId is null when "Auto-assign" was chosen.
  const acceptDonationDirect = useCallback(async (donationId: string, volunteerId: string | null) => {
    if (!ngoId) {
      toast.error('Could not determine your NGO. Please refresh and try again.');
      return;
    }
    const supabase = createClient();

    let assignedVol: { id: string; name: string; phone?: string | null; vehicle?: string | null } | null = null;

    if (volunteerId) {
      assignedVol = volunteers.find(v => v.id === volunteerId) ?? null;
    } else {
      const { data: availableVols } = await supabase
        .from('volunteers')
        .select('id, name, phone, vehicle')
        .eq('ngo_id', ngoId)
        .eq('is_available', true)
        .limit(1);
      assignedVol = availableVols?.[0] || null;
    }

    const { error: pickupError } = await supabase.from('pickups').insert({
      donation_id: donationId,
      ngo_id: ngoId,
      volunteer_id: assignedVol?.id ?? null,
      status: 'assigned',
    });

    if (pickupError) {
      toast.error('Failed to accept donation: ' + pickupError.message);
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
      toast.success('Accepted! No volunteers available — assign one in the Pickups page.');
    }

    await notifyDonorForDonation(
      supabase, donationId, 'pickup_accepted',
      'Your donation was accepted!',
      assignedVol
        ? `${ngoName} accepted your donation. Volunteer ${assignedVol.name} (${assignedVol.vehicle || 'no vehicle listed'}${assignedVol.phone ? ` · ${assignedVol.phone}` : ''}) has been assigned to pick it up.`
        : `${ngoName} accepted your donation and will assign a volunteer soon.`,
      { donation_id: donationId, volunteer_id: assignedVol?.id ?? null, volunteer_name: assignedVol?.name ?? null }
    );

    setSelected(null);
    router.replace('/ngo/map', { scroll: false });
    loadData();
  }, [ngoId, ngoName, volunteers, router]);

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] md:h-screen">
      {/* Mobile list/map toggle — both panes render side by side at md: and up, so this is hidden there */}
      <div className="md:hidden flex gap-1.5 p-2 border-b border-white/10 shrink-0" style={{ background: GLOW_BG }}>
        <button
          onClick={() => setMobileView('list')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium transition-all"
          style={mobileView === 'list'
            ? { background: `${GLOW_COLORS.blue}26`, color: GLOW_COLORS.blue, boxShadow: `0 0 0 1px ${GLOW_COLORS.blue}55` }
            : { background: 'rgba(255,255,255,0.05)', color: '#9ca3af' }}
        >
          <List className="w-4 h-4" /> List ({filtered.length})
        </button>
        <button
          onClick={() => setMobileView('map')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium transition-all"
          style={mobileView === 'map'
            ? { background: `${GLOW_COLORS.blue}26`, color: GLOW_COLORS.blue, boxShadow: `0 0 0 1px ${GLOW_COLORS.blue}55` }
            : { background: 'rgba(255,255,255,0.05)', color: '#9ca3af' }}
        >
          <MapIcon className="w-4 h-4" /> Map
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
      {/* Left sidebar */}
      <div className={clsx(mobileView === 'list' ? 'flex' : 'hidden', 'md:flex', 'w-full md:w-80 shrink-0 border-r border-white/10 flex-col text-white')} style={{ background: GLOW_BG }}>
        <div className="p-4 border-b border-white/10">
          <h2 className="font-bold text-white mb-3">Live Map</h2>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-white/10 bg-white/5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-150"
              placeholder="Search food..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1 flex-wrap">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className="text-xs px-2.5 py-1 rounded-full font-medium transition-all"
                style={
                  category === c
                    ? {
                        background: `${GLOW_COLORS.blue}26`,
                        color: GLOW_COLORS.blue,
                        boxShadow: `0 0 12px ${GLOW_COLORS.blue}55, 0 0 0 1px ${GLOW_COLORS.blue}55`,
                      }
                    : { background: 'rgba(255,255,255,0.05)', color: '#9ca3af' }
                }
              >
                {c === 'all' ? 'All' : c.charAt(0).toUpperCase() + c.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-2 text-xs text-gray-400 bg-white/5">
          <span>{filtered.length} available</span>
          <button onClick={loadData} className="flex items-center gap-1 hover:text-gray-200 transition-colors">
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {filtered.map((d, i) => (
            <motion.button
              key={d.id}
              initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
              onClick={() => selectDonation(d)}
              className={`w-full flex items-start gap-3 p-3 rounded-2xl border text-left transition-all ${
                selected?.id === d.id
                  ? 'bg-white/10'
                  : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20'
              }`}
              style={
                selected?.id === d.id
                  ? { borderColor: GLOW_COLORS.blue, boxShadow: `0 0 0 1px ${GLOW_COLORS.blue}55, 0 0 16px ${GLOW_COLORS.blue}33` }
                  : undefined
              }
            >
              <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={36} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="font-semibold text-sm text-white truncate">{d.food_name}</span>
                  {d.is_urgent && <UrgentBadge />}
                </div>
                <div className="text-xs text-gray-400">{d.quantity_kg} kg</div>
                <div className="text-xs text-gray-500">
                  Expires {formatDistanceToNow(new Date(d.expires_at), { addSuffix: true })}
                </div>
              </div>
            </motion.button>
          ))}
          {filtered.length === 0 && !loading && (
            <div className="py-12 text-center text-sm text-gray-500">
              No donations found
            </div>
          )}
          {loading && (
            <div className="py-12 text-center text-sm text-gray-500">
              <div className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading donations...
            </div>
          )}
        </div>
      </div>

      {/* Map — click a pin to view details and accept, right inside the popup */}
      <div className={clsx(mobileView === 'map' ? 'block' : 'hidden', 'md:block', 'flex-1 relative')}>
        <LiveMap
          donations={filtered}
          onDonationClick={selectDonation}
          focusDonationId={selected?.id ?? null}
          volunteers={volunteers}
          onAcceptDonation={acceptDonationDirect}
          height="100%"
          className="rounded-none"
          darkMode
        />
      </div>
      </div>
    </div>
  );
}

export default function NGOMapPage() {
  return (
    <Suspense>
      <NGOMapView />
    </Suspense>
  );
}
