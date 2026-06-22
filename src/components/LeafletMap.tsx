'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { supabase } from '@/lib/supabase';
import type { SongPlace, Checkin } from '@/types/database';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MARKER_SVGS, PLACE_TYPE_CONFIG } from '@/utils/constants';
import { useAuth } from '@/components/AuthProvider';
import MapFilterBar from './MapFilterBar';
import MapHeader from './MapHeader';
import LocationCard from './LocationCard';
import BottomNav from './BottomNav';
import TourRouteLayer from './TourRouteLayer';
import { LOCATIONS, getLocationById } from '@/data/locations';
import { useClusterMarkers } from '@/hooks/useClusterMarkers';
import { getCache, setCache } from '@/utils/cache';
import CheckinModal from './CheckinModal';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;

// ============================================================
// Fuzzy search utility — supports pinyin initials & full pinyin
// ============================================================
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pinyinPro: any = null;
async function getPinyinPro() {
  if (!pinyinPro) {
    pinyinPro = await import('pinyin-pro');
  }
  return pinyinPro;
}

const pinyinCache = new Map<string, string>();
async function toPinyin(text: string): Promise<string> {
  if (pinyinCache.has(text)) return pinyinCache.get(text)!;
  const pp = await getPinyinPro();
  const full = pp.pinyin(text, { toneType: 'none', type: 'string' });
  const initial = pp.pinyin(text, { pattern: 'first', toneType: 'none', type: 'string' });
  const result = `${full}|${initial}`;
  pinyinCache.set(text, result);
  return result;
}

async function fuzzyMatch(query: string, targets: string[]): Promise<boolean> {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  // Direct substring match first
  for (const t of targets) {
    if (t.toLowerCase().includes(q)) return true;
  }
  // Pinyin match
  try {
    const qPinyin = await toPinyin(q);
    for (const t of targets) {
      const tPinyin = await toPinyin(t);
      if (tPinyin.includes(qPinyin)) return true;
    }
  } catch {
    // silence pinyin errors
  }
  return false;
}

// ============================================================
// Infer place type
// ============================================================
function inferPlaceType(loc: typeof LOCATIONS[0]): keyof typeof MARKER_SVGS {
  if (loc.tour) return 'concert';
  return 'lyric';
}

// ============================================================
// Custom marker icon
// ============================================================
function createCustomIcon(
  status: 'unchecked' | 'checked' | 'hot',
  selected: boolean,
  placeType: keyof typeof MARKER_SVGS = 'lyric'
): L.DivIcon {
  const uncheckedColor = PLACE_TYPE_CONFIG[placeType]?.color ?? '#475569';
  const fill = status === 'checked' ? '#10b981' : status === 'hot' ? '#f59e0b' : uncheckedColor;
  const size = selected ? 56 : status === 'hot' ? 44 : 38;

  // 3D 立体动画效果
  const glowFilter = `filter:drop-shadow(0 0 6px ${fill}) drop-shadow(0 2px 4px rgba(0,0,0,0.4))`;
  const selectedGlow = selected ? `${glowFilter} drop-shadow(0 0 12px ${fill})` : (status === 'hot' ? glowFilter : '');

  // 3D 脉冲环形动画
  const pulseRings = selected || status === 'hot'
    ? `
      <circle cx="18" cy="18" r="20" fill="none" stroke="${fill}" stroke-width="1" opacity="0">
        <animate attributeName="r" values="14;22;14" dur="2s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.6;0;0.6" dur="2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="18" cy="18" r="18" fill="none" stroke="${fill}" stroke-width="1" opacity="0">
        <animate attributeName="r" values="12;20;12" dur="2s" repeatCount="indefinite" begin="0.3s"/>
        <animate attributeName="opacity" values="0.4;0;0.4" dur="2s" repeatCount="indefinite" begin="0.3s"/>
      </circle>
    `
    : '';

  // 基础发光圆环
  const baseRings = `
    <circle cx="18" cy="18" r="16" fill="${fill}" opacity="0.08"/>
    <circle cx="18" cy="18" r="12" fill="${fill}" opacity="0.15"/>
  `;

  const coloredSvg = MARKER_SVGS[placeType].replace(/currentColor/g, fill);

  // 3D 立体容器
  const svg = `
    <div style="
      width:${size}px;
      height:${size}px;
      display:flex;
      align-items:center;
      justify-content:center;
      ${selectedGlow};
      transform-style: preserve-3d;
      animation: ${selected ? 'marker-bounce 1.5s cubic-bezier(0.23,1,0.32,1) infinite' : ''};
    ">
      <svg
        width="${size}"
        height="${size}"
        viewBox="0 0 36 36"
        style="
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
          transform: ${selected ? 'scale(1.15) translateY(-4px)' : 'scale(1)'};
        "
      >
        ${baseRings}
        ${pulseRings}
        ${coloredSvg}
      </svg>
    </div>
  `;

  return L.divIcon({
    html: svg,
    className: 'custom-marker glow-pulse-3d',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// ============================================================
// Map event handlers
// ============================================================
function MapClickHandler({ onMapClick, onZoom }: { onMapClick: () => void; onZoom: (z: number) => void }) {
  const map = useMapEvents({
    click: () => onMapClick(),
    zoomend: () => onZoom(map.getZoom()),
  });
  useEffect(() => {
    onZoom(map.getZoom());
  }, [map, onZoom]);
  return null;
}

function FlyToHandler({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo(target, 12, { duration: 1.2 });
    }
  }, [target, map]);
  return null;
}

// ============================================================
// Types (exported for useClusterMarkers)
// ============================================================
export interface MapMarker {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country: string;
  city: string;
  isHot?: boolean;
}

function buildMarkers(locations: typeof LOCATIONS, dbPlaces: SongPlace[]): MapMarker[] {
  const markers = new Map<string, MapMarker>();
  for (const loc of locations) {
    markers.set(loc.id, {
      id: loc.id,
      name: loc.name,
      lat: loc.lat,
      lng: loc.lng,
      country: loc.country,
      city: loc.city,
      isHot: loc.isHot,
    });
  }
  for (const p of dbPlaces) {
    if (!markers.has(p.id)) {
      markers.set(p.id, {
        id: p.id,
        name: p.city_name,
        lat: p.lat,
        lng: p.lng,
        country: p.country_area,
        city: p.city_name,
      });
    }
  }
  return Array.from(markers.values());
}

// ============================================================
// Main Map Component
// ============================================================
export default function LeafletMap() {
  const { user } = useAuth();
  const [dbPlaces, setDbPlaces] = useState<SongPlace[]>([]);
  const [checkinMap, setCheckinMap] = useState<Record<string, Checkin>>({});
  const [checkinCounts, setCheckinCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState({ search: '', placeType: '', region: '' });
  const [selectedPlace, setSelectedPlace] = useState<SongPlace | null>(null);
  const [selectedStatic, setSelectedStatic] = useState<typeof LOCATIONS[0] | null>(null);
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filteredMarkers, setFilteredMarkers] = useState<MapMarker[]>([]);
  const [showEmptyState, setShowEmptyState] = useState(false);
  const [mapZoom, setMapZoom] = useState(DEFAULT_MAP_ZOOM);

  const { clusters, maxZoom: isMaxZoom } = useClusterMarkers(filteredMarkers, mapZoom);
  const markersRef = useRef<MapMarker[]>([]);

  // Load data (with localStorage cache)
  const loadData = useCallback(async () => {
    setTimeout(() => setLoading(true), 0);

    // Try cache first
    const cachedPlaces = getCache<SongPlace[]>('places');
    const cachedCounts = getCache<Record<string, number>>('counts');
    if (cachedPlaces) {
      setTimeout(() => setDbPlaces(cachedPlaces), 0);
      if (cachedCounts) setTimeout(() => setCheckinCounts(cachedCounts), 0);
    }

    try {
      const { data: placesData } = await supabase
        .from('songs_places')
        .select('*')
        .eq('is_visible', true)
        .order('city_name');
      if (placesData) {
        setDbPlaces(placesData);
        setCache('places', placesData);
      }

      const { data: countsData } = await supabase.from('checkins').select('place_id');
      const counts: Record<string, number> = {};
      if (countsData) countsData.forEach((c) => { counts[c.place_id] = (counts[c.place_id] || 0) + 1; });
      setCheckinCounts(counts);
      setCache('counts', counts);

      if (user) {
        const { data: userCheckins } = await supabase
          .from('checkins')
          .select('*')
          .eq('user_id', user.id);
        const cmap: Record<string, Checkin> = {};
        if (userCheckins) userCheckins.forEach((c) => { cmap[c.place_id] = c; });
        setCheckinMap(cmap);
      }
    } catch { /* supabase not configured — static data works */ }
    setLoading(false);
  }, [user]);

  useEffect(() => { setTimeout(loadData, 0); }, [loadData]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('input[placeholder*="搜索"]')?.focus();
      }
      if (e.key === 'Escape') {
        setSelectedPlace(null);
        setSelectedStatic(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Build markers (memoized to avoid infinite effect loops)
  const allMarkers = useMemo(() => buildMarkers(LOCATIONS, dbPlaces), [dbPlaces]);

  // Update ref in effect (not during render)
  useEffect(() => {
    markersRef.current = allMarkers;
  }, [allMarkers, markersRef]);

  const regions = useMemo(
    () => [...new Set([...LOCATIONS.map(l => l.country), ...dbPlaces.map(p => p.country_area)])].sort(),
    [dbPlaces]
  );

  // Fuzzy filter — run after data loads
  useEffect(() => {
    const doFilter = async () => {
      if (!filter.search && !filter.region) {
        setFilteredMarkers(allMarkers);
        return;
      }
      const results: MapMarker[] = [];
      for (const m of allMarkers) {
        if (filter.region && m.country !== filter.region) continue;
        if (filter.search) {
          const loc = getLocationById(m.id);
          const targets = [m.name, m.city, m.country];
          if (loc) {
            loc.songs.forEach(s => { targets.push(s.name); if (s.lyric) targets.push(s.lyric); });
          }
          if (!(await fuzzyMatch(filter.search, targets))) continue;
        }
        results.push(m);
      }
      setFilteredMarkers(results);
    };
    doFilter();
  }, [filter, allMarkers]);

  // Empty state
  useEffect(() => {
    const isEmpty = filteredMarkers.length === 0 && (!!filter.search || !!filter.region);
    setTimeout(() => setShowEmptyState(isEmpty), 0);
  }, [filteredMarkers, filter.search, filter.region]);

  const handleMarkerClick = useCallback((m: MapMarker) => {
    let loc = getLocationById(m.id);
    if (!loc) {
      loc = LOCATIONS.find((l) => l.name === m.name || l.city === m.city);
    }
    setSelectedStatic(loc ?? null);
    setSelectedPlace(null);
    setFlyTarget([m.lat, m.lng]);
  }, []);

  const handleMapClick = useCallback(() => {
    setSelectedPlace(null);
    setSelectedStatic(null);
  }, []);

  const handleCheckinSuccess = useCallback((placeId: string, checkin: Checkin) => {
    setCheckinMap((prev) => ({ ...prev, [placeId]: checkin }));
    setCheckinCounts((prev) => ({ ...prev, [placeId]: (prev[placeId] || 0) + 1 }));
  }, []);

  const handleOpenCheckin = useCallback(() => {
    if (!user) { window.location.href = '/login'; return; }
    setShowCheckinModal(true);
  }, [user]);

  const displayId = selectedPlace?.id ?? selectedStatic?.id ?? '';
  const displayLoc = selectedStatic;
  const checked = displayId ? !!checkinMap[displayId] : false;

  return (
    <div className="relative w-full h-full flex flex-col">
      <div className="flex-1 relative overflow-hidden">
        <MapHeader />

        <MapFilterBar filter={filter} onChange={setFilter} regions={regions} />

        <MapContainer
          center={DEFAULT_MAP_CENTER}
          zoom={DEFAULT_MAP_ZOOM}
          className="w-full h-full"
          zoomControl={true}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          <MapClickHandler onMapClick={handleMapClick} onZoom={setMapZoom} />
          <FlyToHandler target={flyTarget} />
          <TourRouteLayer />

          {clusters.map((c) => {
            if (isMaxZoom) {
              const m = c.markers[0];
              const isCheckedIn = !!checkinMap[m.id];
              const isHot = m.isHot ?? false;
              const status = isCheckedIn ? 'checked' : isHot ? 'hot' : 'unchecked' as const;
              const isSelected = selectedStatic?.id === m.id;
              const loc = getLocationById(m.id);
              const pType = loc ? inferPlaceType(loc) : 'lyric';
              return (
                <Marker key={m.id} position={[m.lat, m.lng]} icon={createCustomIcon(status, isSelected, pType)} eventHandlers={{ click: () => handleMarkerClick(m) }}>
                  {isSelected && (
                    <Popup className="custom-popup" closeOnClick={false} autoClose={false} closeOnEscapeKey={true}>
                      <div className="p-3 min-w-[200px] text-center space-y-1">
                        <p style={{ color: 'var(--text-primary)' }} className="font-semibold text-sm">{m.name}</p>
                        {displayLoc?.songs[0] && <p style={{ color: 'var(--text-secondary)' }} className="text-xs">《{displayLoc.songs[0].name}》</p>}
                        {displayLoc?.songs[0]?.lyric && <p style={{ color: 'var(--text-muted)' }} className="text-[10px] italic">&ldquo;{displayLoc.songs[0].lyric}&rdquo;</p>}
                      </div>
                    </Popup>
                  )}
                </Marker>
              );
            }
            const sz = Math.min(28 + c.count * 2, 52);
            const fill = c.count > 10 ? '#d4b886' : c.count > 5 ? '#b5788e' : '#5b8fa8';
            const ci = L.divIcon({
              html: `<div style="width:${sz}px;height:${sz}px;background:${fill}22;border:2px solid ${fill};border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:${sz>36?12:10}px;font-weight:700;color:${fill};box-shadow:0 0 12px ${fill}33;cursor:pointer;">${c.count}</div>`,
              className: '', iconSize: [sz, sz], iconAnchor: [sz/2, sz/2],
            });
            return <Marker key={c.id} position={[c.lat, c.lng]} icon={ci} eventHandlers={{ click: () => setFlyTarget([c.lat, c.lng]) }} />;
          })}
        </MapContainer>

        {/* Legend */}
        <div
          className="absolute bottom-4 left-4 rounded-xl px-3 py-2.5 flex flex-col gap-2 z-[400]"
          style={{ background: 'var(--glass-bg)', backdropFilter: 'blur(16px)', border: '1px solid var(--glass-border)' }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#5b8fa8' }} />
            <span style={{ color: 'var(--text-secondary)' }} className="text-[10px]">未打卡</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#6b9e7a' }} />
            <span style={{ color: 'var(--text-secondary)' }} className="text-[10px]">已打卡</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#d4b886' }} />
            <span style={{ color: 'var(--text-secondary)' }} className="text-[10px]">热门</span>
          </div>
        </div>

        {showEmptyState && (
          <div className="absolute inset-0 flex items-center justify-center z-[400] pointer-events-none">
            <div
              className="rounded-xl px-5 py-3 text-center pointer-events-auto"
              style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                backdropFilter: 'blur(16px)',
              }}
            >
              <p className="text-sm font-display" style={{ color: 'var(--text-primary)' }}>未找到匹配地标</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                试试其他关键词或
                <button
                  onClick={() => setFilter({ search: '', placeType: '', region: '' })}
                  className="ml-1 underline hover:brightness-125"
                  style={{ color: 'var(--primary)' }}
                >清除筛选</button>
              </p>
            </div>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center z-[1000]" style={{ background: 'var(--bg-overlay)' }}>
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-transparent border-t-[#d4b886] animate-spin" style={{ borderTopColor: '#d4b886' }} />
              <span style={{ color: 'var(--text-muted)' }} className="text-xs">加载中...</span>
            </div>
          </div>
        )}
      </div>

      {displayLoc && (
        <div className="flex-shrink-0 z-[500]">
          <LocationCard
            location={displayLoc}
            checked={checked}
            checkinCount={checkinCounts[displayLoc.id] ?? displayLoc.checkinCount}
            onClose={() => { setSelectedPlace(null); setSelectedStatic(null); }}
            onCheckin={handleOpenCheckin}
          />
        </div>
      )}

      {showCheckinModal && selectedPlace && (
        <CheckinModal
          place={selectedPlace}
          canRealCheckin={false}
          onClose={() => setShowCheckinModal(false)}
          onSuccess={(checkin) => {
            handleCheckinSuccess(selectedPlace.id, checkin);
            setShowCheckinModal(false);
          }}
        />
      )}

      <BottomNav />
    </div>
  );
}