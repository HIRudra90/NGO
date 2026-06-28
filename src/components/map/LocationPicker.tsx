// @ts-nocheck
'use client';
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';

interface LocationPickerProps {
  onLocationSelect: (loc: { lat: number; lng: number; address: string }) => void;
  initialLat?: number;
  initialLng?: number;
  /** Renders dark basemap tiles + dark chrome, to match a dark-themed page. */
  darkMode?: boolean;
}

export default function LocationPicker({
  onLocationSelect,
  initialLat = 3.139,
  initialLng = 101.6869,
  darkMode = false,
}: LocationPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const iconRef = useRef<any>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let mounted = true;

    async function init() {
      const L = (await import('leaflet')).default;
      if (!mapRef.current || !mounted || mapInstanceRef.current) return;

      const map = L.map(mapRef.current, {
        center: [initialLat, initialLng],
        zoom: 14,
        zoomControl: true,
      });

      if (darkMode) {
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 19, subdomains: 'abcd',
        }).addTo(map);
      } else {
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
        }).addTo(map);
      }

      const icon = L.divIcon({
        html: `<div style="
          width:32px;height:32px;border-radius:50% 50% 50% 0;
          background:#22c55e;border:3px solid white;
          box-shadow:0 2px 8px rgba(0,0,0,0.3);
          transform:rotate(-45deg);
        "></div>`,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 32],
      });

      iconRef.current = icon;

      map.on('click', async (e: any) => {
        const { lat, lng } = e.latlng;
        await placeMarker(map, L, icon, lat, lng);
      });

      mapInstanceRef.current = map;
    }

    init();
    return () => { mounted = false; };
  }, []);

  async function reverseGeocode(lat: number, lng: number): Promise<string> {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await res.json();
      return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    } catch {
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
  }

  async function placeMarker(map: any, L: any, icon: any, lat: number, lng: number) {
    setCoords({ lat, lng });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
    }

    const address = await reverseGeocode(lat, lng);
    onLocationSelect({ lat, lng, address });
  }

  async function handleUseCurrentLocation() {
    setLocationError(null);

    // Check geolocation support
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser. Please click on the map to set your location.');
      return;
    }

    // Check if map is ready
    if (!mapInstanceRef.current) {
      setLocationError('Map is still loading. Please wait a moment and try again.');
      return;
    }

    setIsLocating(true);

    // Request permission and get position
    navigator.geolocation.getCurrentPosition(
      // success callback — wrapped in try/finally so setIsLocating always resets
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;

          const map = mapInstanceRef.current;
          if (!map) return;

          const L = (await import('leaflet')).default;
          const icon = iconRef.current ?? L.divIcon({
            html: `<div style="
              width:32px;height:32px;border-radius:50% 50% 50% 0;
              background:#22c55e;border:3px solid white;
              box-shadow:0 2px 8px rgba(0,0,0,0.3);
              transform:rotate(-45deg);
            "></div>`,
            className: '',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
          });

          map.setView([lat, lng], 16);
          await placeMarker(map, L, icon, lat, lng);
          setLocationError(null);
        } catch (err) {
          setLocationError('Could not place your location on the map. Please click on the map manually.');
        } finally {
          setIsLocating(false);
        }
      },
      // error callback
      (err) => {
        setIsLocating(false);
        if (err.code === 1 /* PERMISSION_DENIED */) {
          setLocationError(
            'Location access was denied. Please allow location access in your browser settings, or click on the map to set your location manually.'
          );
        } else if (err.code === 2 /* POSITION_UNAVAILABLE */) {
          setLocationError('Your location is currently unavailable. Please click on the map to set it manually.');
        } else if (err.code === 3 /* TIMEOUT */) {
          setLocationError('Location request timed out. Please try again or click on the map manually.');
        } else {
          setLocationError('Unable to retrieve your location. Please click on the map manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  return (
    <div className="space-y-3">
      {/* Current Location Button */}
      <button
        type="button"
        onClick={handleUseCurrentLocation}
        disabled={isLocating}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          width: '100%',
          padding: '12px 16px',
          borderRadius: '12px',
          border: '2px solid #22c55e',
          background: isLocating
            ? '#f0fdf4'
            : 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
          color: isLocating ? '#16a34a' : 'white',
          fontWeight: 600,
          fontSize: '15px',
          cursor: isLocating ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s ease',
          boxShadow: isLocating ? 'none' : '0 2px 8px rgba(34,197,94,0.3)',
        }}
      >
        {isLocating ? (
          <>
            <svg
              style={{ width: 18, height: 18, animation: 'spin 1s linear infinite', flexShrink: 0 }}
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle cx="12" cy="12" r="10" stroke="#22c55e" strokeWidth="3" strokeDasharray="31.4" strokeDashoffset="10" />
            </svg>
            Detecting your location…
          </>
        ) : (
          <>
            <svg style={{ width: 20, height: 20, flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="3" fill="currentColor" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
              <circle cx="12" cy="12" r="7" />
            </svg>
            📍 Use My Current Location
          </>
        )}
      </button>

      {/* Permission / error hint shown BEFORE clicking */}
      {!isLocating && !locationError && !coords && (
        <p style={{ fontSize: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textAlign: 'center' }}>
          Your browser will ask for location permission when you click the button above.
        </p>
      )}

      {/* Error message */}
      {locationError && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: darkMode ? 'rgba(239,68,68,0.12)' : '#fef2f2',
            border: darkMode ? '1px solid rgba(239,68,68,0.25)' : '1px solid #fecaca',
            color: darkMode ? '#f87171' : '#dc2626',
            fontSize: '13px',
            lineHeight: 1.5,
          }}
        >
          ⚠️ {locationError}
        </div>
      )}

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ flex: 1, height: '1px', background: darkMode ? 'rgba(255,255,255,0.1)' : '#e5e7eb' }} />
        <span style={{ fontSize: '12px', color: darkMode ? '#9ca3af' : '#9ca3af', fontWeight: 500 }}>OR CLICK ON MAP</span>
        <div style={{ flex: 1, height: '1px', background: darkMode ? 'rgba(255,255,255,0.1)' : '#e5e7eb' }} />
      </div>

      {/* Map */}
      <div className="relative">
        <div
          ref={mapRef}
          style={{ height: '280px' }}
          className={`rounded-xl overflow-hidden border ${darkMode ? 'border-white/10 dark-map' : 'border-gray-200'}`}
        />
        {!coords && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className={`backdrop-blur rounded-xl px-4 py-2 text-sm shadow-sm border ${
              darkMode ? 'bg-[#13112b]/90 text-gray-300 border-white/10' : 'bg-white/90 text-gray-500 border-gray-200'
            }`}>
              Click on the map to set pickup location
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .dark-map.leaflet-container,
        .dark-map .leaflet-container { background: #0a0a1a !important; }
        .dark-map .leaflet-tile-pane,
        .dark-map .leaflet-tile-container { background: #0a0a1a !important; }
        .dark-map .leaflet-tile { filter: brightness(2) contrast(1.1) saturate(1.2); }
        .dark-map .leaflet-control-zoom a { background: #13112b; color: #d1d5db; border-color: rgba(255,255,255,0.1) !important; }
        .dark-map .leaflet-control-zoom a:hover { background: #1a1a3d; color: #fff; }
      `}</style>
    </div>
  );
}
