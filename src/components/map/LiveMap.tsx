// @ts-nocheck
'use client';
import { useEffect, useRef, useState } from 'react';
import { Donation } from '@/types/database';
import { formatDistanceToNow } from 'date-fns';
import 'leaflet/dist/leaflet.css';

export interface NgoMarker {
  id: string;
  org_name: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  coverage_radius?: number;
  capacity_kg?: number;
  is_verified?: boolean;
}

interface VolunteerOption {
  id: string;
  name: string;
  vehicle?: string | null;
  is_available: boolean;
}

interface MapProps {
  donations?: Donation[];
  ngos?: NgoMarker[];
  center?: [number, number];
  zoom?: number;
  onDonationClick?: (donation: Donation) => void;
  onNgoClick?: (ngo: NgoMarker) => void;
  showNGOs?: boolean;
  className?: string;
  height?: string;
  /** When set, pans the map to and opens the popup for this donation — used for deep-linking from notifications */
  focusDonationId?: string | null;
  /** Volunteers available for manual assignment, shown in the donation popup's "Choose volunteer" dropdown */
  volunteers?: VolunteerOption[];
  /** Called when "Accept Donation" is clicked inside the popup. volunteerId is null when auto-assign mode is active. */
  onAcceptDonation?: (donationId: string, volunteerId: string | null) => void;
  /** Renders dark basemap tiles + dark popups/legend/chrome, to match the NGO section's dark theme. */
  darkMode?: boolean;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const categoryColor: Record<string, string> = {
  cooked: '#22c55e', raw: '#84cc16', bakery: '#f59e0b',
  vegetables: '#10b981', fruits: '#f97316', dairy: '#6366f1',
  canned: '#8b5cf6', mixed: '#06b6d4', other: '#6b7280',
};

export default function LiveMap({
  donations = [],
  ngos = [],
  center = [3.1390, 101.6869],
  zoom = 12,
  onDonationClick,
  onNgoClick,
  className = '',
  height = '100%',
  focusDonationId = null,
  volunteers = [],
  onAcceptDonation,
  darkMode = false,
}: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const autoCenteredRef = useRef(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let mounted = true;

    async function initMap() {
      const L = (await import('leaflet')).default;
      if (!mapRef.current || !mounted || mapInstanceRef.current) return;

      const map = L.map(mapRef.current, {
        center, zoom, zoomControl: false, attributionControl: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);
      // No attribution control — kept off the map entirely per product decision.
      if (darkMode) {
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 19, subdomains: 'abcd',
        }).addTo(map);
      } else {
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);
      }

      markersRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      if (mounted) setIsLoaded(true);
    }

    initMap();
    return () => {
      mounted = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // Already torn down (e.g. React Strict Mode double-invoking effects in dev) — ignore.
        }
        mapInstanceRef.current = null;
      }
      markersRef.current = null;
    };
  }, []);

  // Update markers whenever data changes
  useEffect(() => {
    if (!isLoaded || !mapInstanceRef.current || !markersRef.current) return;

    let cancelled = false;
    let popupTimeoutId: ReturnType<typeof setTimeout> | null = null;

    async function updateMarkers() {
      const L = (await import('leaflet')).default;
      // Guard against the component having unmounted (or this effect re-running)
      // while the dynamic import above was in flight.
      if (cancelled) return;
      const map = mapInstanceRef.current;
      const layer = markersRef.current;
      if (!map || !layer) return;
      layer.clearLayers();

      // Popup color tokens — swapped for dark equivalents when darkMode is on.
      const popupBg = darkMode ? '#13112b' : 'white';
      const popupText = darkMode ? '#f3f4f6' : '#111827';
      const popupSubtext = darkMode ? '#9ca3af' : '#6b7280';
      const popupFaint = darkMode ? '#6b7280' : '#9ca3af';
      const popupBoxBg = darkMode ? 'rgba(255,255,255,0.06)' : '#f9fafb';
      const popupBorder = darkMode ? 'rgba(255,255,255,0.12)' : '#e5e7eb';
      const popupInactiveBg = darkMode ? 'rgba(255,255,255,0.08)' : '#f3f4f6';
      const popupInactiveText = darkMode ? '#9ca3af' : '#6b7280';
      const ngoHeaderBg = darkMode ? 'rgba(59,130,246,0.12)' : '#eff6ff';
      const ngoHeaderBorder = darkMode ? 'rgba(59,130,246,0.25)' : '#dbeafe';
      const ngoTitleColor = darkMode ? '#93c5fd' : '#1e40af';

      // ── Donation markers ──────────────────────────────────────────────
      let focusedMarker: any = null;

      donations.forEach(d => {
        if (!d.pickup_lat || !d.pickup_lng) return;
        const color = categoryColor[d.category] || '#22c55e';
        const isUrgent = d.is_urgent;
        const expiresIn = formatDistanceToNow(new Date(d.expires_at), { addSuffix: true });
        const photoUrl = d.photo_urls?.[0];
        const donorName = (d as any).donors?.org_name;

        const pinHtml = `
          <div style="position:relative">
            ${isUrgent ? `<div style="
              position:absolute;top:-6px;left:-6px;right:-6px;bottom:-6px;
              border-radius:50%;background:${color}33;
              animation:mapPulse 1.5s ease-in-out infinite;
            "></div>` : ''}
            <div style="
              width:36px;height:36px;border-radius:50%;background:${color};
              border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);
              display:flex;align-items:center;justify-content:center;
              font-size:16px;cursor:pointer;position:relative;
            ">${getCategoryEmoji(d.category)}</div>
          </div>`;

        const icon = L.divIcon({ html: pinHtml, className: '', iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -20] });
        const marker = L.marker([d.pickup_lat, d.pickup_lng], { icon });

        const canAccept = d.status === 'available' && !!onAcceptDonation;
        const availableVolunteers = volunteers.filter(v => v.is_available);

        const assignmentSectionHtml = canAccept ? `
          <div data-donation-assign="${d.id}" data-mode="auto" style="margin-bottom:8px">
            <div style="display:flex;gap:6px;margin-bottom:6px">
              <div id="mode-auto-${d.id}" onclick="window.__setAssignMode?.('${d.id}','auto')"
                style="flex:1;padding:5px;border-radius:8px;font-size:11px;font-weight:600;text-align:center;cursor:pointer;background:#16a34a;color:white;">
                Auto-assign
              </div>
              <div id="mode-manual-${d.id}" onclick="window.__setAssignMode?.('${d.id}','manual')"
                style="flex:1;padding:5px;border-radius:8px;font-size:11px;font-weight:600;text-align:center;cursor:pointer;background:${popupInactiveBg};color:${popupInactiveText};">
                Choose volunteer
              </div>
            </div>
            <div id="auto-note-${d.id}" style="display:block;background:${darkMode ? 'rgba(34,197,94,0.12)' : '#f0fdf4'};border-radius:8px;padding:6px 10px;font-size:11px;color:${darkMode ? '#4ade80' : '#15803d'};">
              A volunteer will be <strong>auto-assigned</strong> when you accept.
            </div>
            <div id="manual-select-${d.id}" style="display:none">
              <select id="vol-select-${d.id}" style="width:100%;padding:6px 8px;border-radius:8px;border:1px solid ${popupBorder};font-size:12px;color:${popupText};background:${popupBg};">
                <option value="">Select a volunteer…</option>
                ${availableVolunteers.map(v => `<option value="${v.id}">${escapeHtml(v.name)}${v.vehicle ? ` — ${escapeHtml(v.vehicle)}` : ''}</option>`).join('')}
                ${availableVolunteers.length === 0 ? '<option value="" disabled>No volunteers available right now</option>' : ''}
              </select>
            </div>
          </div>` : '';

        const actionButtonHtml = canAccept
          ? `<div style="background:#16a34a;color:white;padding:9px 12px;border-radius:8px;font-size:12px;font-weight:600;text-align:center;cursor:pointer;"
              onclick="window.__mapAcceptDonation?.('${d.id}')">
              Accept Donation
            </div>`
          : `<div style="background:#16a34a;color:white;padding:8px 12px;border-radius:8px;font-size:12px;font-weight:600;text-align:center;cursor:pointer;"
              onclick="window.__mapSelectDonation?.('${d.id}')">
              ${d.status === 'available' ? 'Accept Donation' : 'View Details'}
            </div>`;

        const popupHtml = `
          <div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:250px;max-width:270px;background:${popupBg};color:${popupText}">
            ${photoUrl ? `<img src="${escapeHtml(photoUrl)}" style="width:100%;height:90px;object-fit:cover;display:block;border-radius:8px 8px 0 0" onerror="this.style.display='none'" />` : ''}
            <div style="padding:10px 14px 0">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <div style="font-weight:700;font-size:14px;color:${popupText}">${escapeHtml(d.food_name)}</div>
                ${isUrgent ? `<span style="background:#ef4444;color:white;font-size:9px;font-weight:700;padding:3px 7px;border-radius:999px;white-space:nowrap">URGENT</span>` : ''}
              </div>
              <div style="font-size:11px;color:${popupSubtext};margin-top:2px;text-transform:capitalize">
                ${escapeHtml(d.category)}${donorName ? ` · ${escapeHtml(donorName)}` : ''}
              </div>
            </div>
            <div style="padding:10px 14px 0">
              <div style="display:flex;gap:8px;margin-bottom:8px">
                <div style="flex:1;background:${popupBoxBg};border-radius:8px;padding:6px 8px;font-size:11px;">
                  <div style="color:${popupFaint};margin-bottom:2px">Quantity</div>
                  <div style="font-weight:600;color:${popupText};font-size:12px">${d.quantity_kg} kg${d.quantity_pax ? ` / ${d.quantity_pax} pax` : ''}</div>
                </div>
                <div style="flex:1;background:${popupBoxBg};border-radius:8px;padding:6px 8px;font-size:11px;">
                  <div style="color:${popupFaint};margin-bottom:2px">Expires</div>
                  <div style="font-weight:600;font-size:12px;color:${isUrgent ? '#ef4444' : popupText}">${expiresIn}</div>
                </div>
              </div>
              ${d.description ? `<div style="font-size:11px;color:${popupSubtext};background:${popupBoxBg};border-radius:8px;padding:6px 8px;margin-bottom:8px;line-height:1.4">${escapeHtml(d.description)}</div>` : ''}
              ${d.pickup_address ? `<div style="font-size:11px;color:${popupSubtext};margin-bottom:8px">📍 ${escapeHtml(d.pickup_address)}</div>` : ''}
              ${assignmentSectionHtml}
            </div>
            <div style="padding:0 14px 12px">
              ${actionButtonHtml}
            </div>
          </div>`;

        marker.bindPopup(popupHtml, { maxWidth: 280, closeButton: true });
        marker.on('click', () => { if (onDonationClick) onDonationClick(d); });
        layer.addLayer(marker);

        if (focusDonationId && d.id === focusDonationId) {
          focusedMarker = marker;
        }
      });

      // Deep-link: pan to and open the popup for the focused donation
      if (focusedMarker) {
        map.setView(focusedMarker.getLatLng(), Math.max(map.getZoom(), 15), { animate: true });
        popupTimeoutId = setTimeout(() => {
          // The effect may have re-run (new data) or unmounted since this was scheduled,
          // which would have removed this marker from the map via clearLayers() above —
          // opening a popup on a detached marker is what throws "_leaflet_pos" errors.
          if (cancelled || !mapInstanceRef.current || !layer.hasLayer(focusedMarker)) return;
          focusedMarker.openPopup();
        }, 350);
      }

      // ── NGO markers ───────────────────────────────────────────────────
      ngos.forEach(ngo => {
        if (!ngo.lat || !ngo.lng) return;

        const ngoIcon = L.divIcon({
          html: `
            <div style="position:relative">
              <div style="
                width:38px;height:38px;border-radius:10px;
                background:linear-gradient(135deg,#3b82f6 0%,#1d4ed8 100%);
                border:3px solid white;box-shadow:0 2px 10px rgba(59,130,246,0.45);
                display:flex;align-items:center;justify-content:center;
                font-size:18px;cursor:pointer;
              ">🏢</div>
              ${ngo.is_verified ? `<div style="
                position:absolute;top:-4px;right:-4px;width:14px;height:14px;
                background:#22c55e;border:2px solid white;border-radius:50%;
              "></div>` : ''}
            </div>`,
          className: '',
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -22],
        });

        const marker = L.marker([ngo.lat, ngo.lng], { icon: ngoIcon });

        const popupHtml = `
          <div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:210px;background:${popupBg}">
            <div style="background:${ngoHeaderBg};padding:12px 16px;border-bottom:1px solid ${ngoHeaderBorder}">
              <div style="display:flex;align-items:center;gap:6px">
                <span style="font-size:18px">🏢</span>
                <div>
                  <div style="font-weight:700;font-size:13px;color:${ngoTitleColor}">${escapeHtml(ngo.org_name)}</div>
                  ${ngo.is_verified ? `<div style="font-size:10px;color:${darkMode ? '#4ade80' : '#16a34a'};font-weight:600">Verified NGO</div>` : `<div style="font-size:10px;color:${darkMode ? '#fbbf24' : '#d97706'}">Pending Verification</div>`}
                </div>
              </div>
            </div>
            <div style="padding:10px 16px">
              ${ngo.address ? `<div style="font-size:11px;color:${popupSubtext};margin-bottom:6px">${escapeHtml(ngo.address)}</div>` : ''}
              ${ngo.capacity_kg ? `<div style="font-size:11px;color:${popupSubtext};margin-bottom:4px">Capacity: ${ngo.capacity_kg} kg</div>` : ''}
              ${ngo.coverage_radius ? `<div style="font-size:11px;color:${popupSubtext}">Coverage: ${ngo.coverage_radius} km radius</div>` : ''}
            </div>
            <div style="padding:4px 16px 12px">
              <div style="background:#3b82f6;color:white;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:600;text-align:center;cursor:pointer;"
                onclick="window.__mapSelectNgo?.('${ngo.id}')">
                Select This NGO
              </div>
            </div>
          </div>`;

        marker.bindPopup(popupHtml, { maxWidth: 260, closeButton: false });
        marker.on('click', () => { if (onNgoClick) onNgoClick(ngo); });
        layer.addLayer(marker);
      });

      // Global callbacks for popup buttons
      if (onDonationClick) {
        (window as any).__mapSelectDonation = (id: string) => {
          const d = donations.find(x => x.id === id);
          if (d) { onDonationClick(d); map.closePopup(); }
        };
      }
      if (onNgoClick) {
        (window as any).__mapSelectNgo = (id: string) => {
          const ngo = ngos.find(n => n.id === id);
          if (ngo) { onNgoClick(ngo); map.closePopup(); }
        };
      }

      // Toggle between auto-assign / choose-volunteer inside a donation popup (pure DOM, no React)
      (window as any).__setAssignMode = (donationId: string, mode: 'auto' | 'manual') => {
        const wrap = document.querySelector(`[data-donation-assign="${donationId}"]`);
        const autoBtn = document.getElementById(`mode-auto-${donationId}`);
        const manualBtn = document.getElementById(`mode-manual-${donationId}`);
        const autoNote = document.getElementById(`auto-note-${donationId}`);
        const manualSelect = document.getElementById(`manual-select-${donationId}`);
        if (!wrap || !autoBtn || !manualBtn || !autoNote || !manualSelect) return;

        wrap.setAttribute('data-mode', mode);
        if (mode === 'auto') {
          autoBtn.style.background = '#16a34a'; autoBtn.style.color = 'white';
          manualBtn.style.background = '#f3f4f6'; manualBtn.style.color = '#6b7280';
          autoNote.style.display = 'block';
          manualSelect.style.display = 'none';
        } else {
          manualBtn.style.background = '#16a34a'; manualBtn.style.color = 'white';
          autoBtn.style.background = '#f3f4f6'; autoBtn.style.color = '#6b7280';
          autoNote.style.display = 'none';
          manualSelect.style.display = 'block';
        }
      };

      // Accept Donation button inside the popup — reads the chosen mode/volunteer from the DOM
      if (onAcceptDonation) {
        (window as any).__mapAcceptDonation = (donationId: string) => {
          const wrap = document.querySelector(`[data-donation-assign="${donationId}"]`);
          const mode = wrap?.getAttribute('data-mode') || 'auto';
          let volunteerId: string | null = null;
          if (mode === 'manual') {
            const select = document.getElementById(`vol-select-${donationId}`) as HTMLSelectElement | null;
            volunteerId = select?.value || null;
            if (!volunteerId) {
              if (select) { select.style.border = '1px solid #ef4444'; }
              return;
            }
          }
          onAcceptDonation(donationId, volunteerId);
          map.closePopup();
        };
      }
    }

    updateMarkers();

    return () => {
      cancelled = true;
      if (popupTimeoutId) clearTimeout(popupTimeoutId);
    };
  }, [donations, ngos, isLoaded, onDonationClick, onNgoClick, focusDonationId, volunteers, onAcceptDonation]);

  // On first load, center the map on the most crowded cluster of donations
  // instead of a fixed default point — so the busiest area is visible right away.
  useEffect(() => {
    if (!isLoaded || !mapInstanceRef.current) return;
    if (autoCenteredRef.current || focusDonationId) return;

    const valid = donations.filter(d => d.pickup_lat && d.pickup_lng);
    if (valid.length === 0) return;

    // Bin donations into ~5km grid cells and find the densest one
    const cellSize = 0.05;
    const bins = new Map<string, typeof valid>();
    valid.forEach(d => {
      const key = `${Math.round(d.pickup_lat / cellSize)}_${Math.round(d.pickup_lng / cellSize)}`;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key)!.push(d);
    });

    let densestGroup = valid;
    let maxCount = 0;
    bins.forEach(group => {
      if (group.length > maxCount) {
        maxCount = group.length;
        densestGroup = group;
      }
    });

    const avgLat = densestGroup.reduce((sum, d) => sum + d.pickup_lat, 0) / densestGroup.length;
    const avgLng = densestGroup.reduce((sum, d) => sum + d.pickup_lng, 0) / densestGroup.length;

    try {
      mapInstanceRef.current.setView([avgLat, avgLng], densestGroup.length > 1 ? 13 : 12, { animate: true });
      autoCenteredRef.current = true;
    } catch {
      // Map may have been torn down between the isLoaded check above and this call — ignore.
    }
  }, [donations, isLoaded, focusDonationId]);

  return (
    <div className={`relative overflow-hidden rounded-2xl ${darkMode ? 'bg-[#0a0a1a]' : 'bg-gray-100'} ${className}`} style={{ height }}>
      <div ref={mapRef} className={`w-full h-full ${darkMode ? 'dark-map' : ''}`} />

      {!isLoaded && (
        <div className={`absolute inset-0 flex items-center justify-center ${darkMode ? 'bg-[#0a0a1a]' : 'bg-gray-100'}`}>
          <div className="flex flex-col items-center gap-3">
            <div className={`w-10 h-10 border-3 border-t-transparent rounded-full animate-spin ${darkMode ? 'border-blue-500' : 'border-brand-500'}`} />
            <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Loading map...</span>
          </div>
        </div>
      )}

      {/* Legend */}
      {isLoaded && (
        <div className={`absolute top-4 right-4 backdrop-blur rounded-xl shadow-sm p-3 text-xs space-y-1.5 z-[500] ${
          darkMode ? 'bg-[#13112b]/90 border border-white/10' : 'bg-white/90 border border-gray-100'
        }`}>
          <div className={`font-semibold mb-1 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Map Legend</div>
          {ngos.some(n => n.lat && n.lng) && (
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md flex items-center justify-center text-sm"
                style={{ background: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', color: 'white' }}>🏢</div>
              <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>NGO</span>
            </div>
          )}
          {donations.length > 0 && (
            <>
              <div className={`text-[10px] font-medium mt-1 mb-0.5 ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>Food Donations</div>
              {Object.entries(categoryColor).slice(0, 4).map(([cat, col]) => (
                <div key={cat} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: col }} />
                  <span className={`capitalize ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{cat}</span>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      <style>{`
        @keyframes mapPulse {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.4); opacity: 0.2; }
        }
        .dark-map .leaflet-popup-content-wrapper { background: #13112b; color: #f3f4f6; box-shadow: 0 0 0 1px rgba(99,102,241,0.3), 0 8px 24px rgba(0,0,0,0.5); }
        .dark-map .leaflet-popup-content { margin: 0; }
        .dark-map .leaflet-popup-tip { background: #13112b; box-shadow: none; }
        .dark-map .leaflet-popup-close-button { color: #9ca3af !important; }
        .dark-map .leaflet-popup-close-button:hover { color: #f3f4f6 !important; }
        .dark-map .leaflet-control-zoom a { background: #13112b; color: #d1d5db; border-color: rgba(255,255,255,0.1) !important; }
        .dark-map .leaflet-control-zoom a:hover { background: #1a1a3d; color: #fff; }
        .dark-map.leaflet-container,
        .dark-map .leaflet-container,
        .dark-map .leaflet-tile-pane,
        .dark-map .leaflet-tile-container { background: #0a0a1a !important; }
        .dark-map .leaflet-tile { filter: brightness(2) contrast(1.1) saturate(1.2); }
      `}</style>
    </div>
  );
}

function getCategoryEmoji(category: string): string {
  const map: Record<string, string> = {
    cooked: '🍱', raw: '🥩', bakery: '🍞',
    vegetables: '🥦', fruits: '🍊', dairy: '🥛',
    canned: '🥫', mixed: '🍽️', other: '📦',
  };
  return map[category] || '🍴';
}
