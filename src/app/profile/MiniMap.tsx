'use client';

import { useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline } from 'react-leaflet';
import { LOCATIONS } from '@/data/locations';
import type { Checkin } from '@/hooks/useCheckins';
import 'leaflet/dist/leaflet.css';

interface MiniMapProps {
  checkins: Checkin[];
}

export default function MiniMap({ checkins }: MiniMapProps) {
  const checkedIds = useMemo(() => new Set(checkins.map((c) => c.locationId)), [checkins]);
  const hasCheckedIn = useMemo(() => (id: string) => checkedIds.has(id), [checkedIds]);

  const checkedLocs = useMemo(
    () => LOCATIONS.filter((l) => hasCheckedIn(l.id)),
    [hasCheckedIn]
  );

  // 按打卡时间排序形成路线
  const routePath = useMemo(() => {
    if (checkedLocs.length < 2) return [];
    const ordered = checkins
      .map((c) => {
        const loc = LOCATIONS.find((l) => l.id === c.locationId);
        return loc ? { ...c, lat: loc.lat, lng: loc.lng } : null;
      })
      .filter(Boolean)
      .sort((a, b) => new Date(a!.createdAt).getTime() - new Date(b!.createdAt).getTime());

    return ordered.map((c) => [c!.lat, c!.lng] as [number, number]);
  }, [checkins, checkedLocs.length]);

  return (
    <MapContainer
      center={checkedLocs.length > 0
        ? [checkedLocs.reduce((s, l) => s + l.lat, 0) / checkedLocs.length,
           checkedLocs.reduce((s, l) => s + l.lng, 0) / checkedLocs.length]
        : [25, 110]}
      zoom={checkedLocs.length > 0 ? 3 : 2}
      style={{ width: '100%', height: '100%' }}
      zoomControl={false}
      attributionControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />

      {/* 路线连线 */}
      {routePath.length >= 2 && (
        <Polyline
          positions={routePath}
          pathOptions={{
            color: '#d4b886',
            weight: 2,
            opacity: 0.5,
            dashArray: '4, 4',
          }}
        />
      )}

      {/* 起点和终点图标 */}
      {checkedLocs.length > 0 && LOCATIONS.map((loc) => {
        const isChecked = hasCheckedIn(loc.id);
        return (
          <CircleMarker
            key={loc.id}
            center={[loc.lat, loc.lng]}
            radius={isChecked ? 6 : 3}
            pathOptions={{
              fillColor: isChecked ? '#d4b886' : 'rgba(122,113,102,0.35)',
              color: 'transparent',
              fillOpacity: isChecked ? 0.9 : 0.3,
            }}
          />
        );
      })}
    </MapContainer>
  );
}