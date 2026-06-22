'use client';

import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { LOCATIONS } from '@/data/locations';

/** FEAR AND DREAMS 巡演路线 */
const TOUR_STOPS = LOCATIONS
  .filter((l) => l.tour)
  .map((l) => ({
    name: l.name,
    lat: l.lat,
    lng: l.lng,
    venue: l.tour!.venue,
    period: l.tour!.period,
    shows: l.tour!.shows,
  }))
  .sort((a, b) => a.period.localeCompare(b.period));

export default function TourRouteLayer() {
  const map = useMap();

  useEffect(() => {
    if (TOUR_STOPS.length < 2) return;

    const lines: L.Polyline[] = [];

    // Draw connected path between tour stops
    for (let i = 0; i < TOUR_STOPS.length - 1; i++) {
      const from = TOUR_STOPS[i];
      const to = TOUR_STOPS[i + 1];

      // Great circle arc
      const latlngs: [number, number][] = [];
      const steps = 50;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const lat = from.lat + (to.lat - from.lat) * t;
        const lng = from.lng + (to.lng - from.lng) * t;
        // Slight arc offset
        const arcOffset = Math.sin(t * Math.PI) * 8;
        latlngs.push([lat + arcOffset * 0.1, lng + arcOffset * 0.15]);
      }

      const line = L.polyline(latlngs, {
        color: '#d4b886',
        weight: 1.5,
        opacity: 0.35,
        dashArray: '4, 6',
        dashOffset: String(i * 4),
      }).addTo(map);

      lines.push(line);
    }

    // Add start/end markers
    const first = TOUR_STOPS[0];
    const last = TOUR_STOPS[TOUR_STOPS.length - 1];

    const startIcon = L.divIcon({
      html: `<div style="width:12px;height:12px;background:#6b9e7a;border:2px solid rgba(107,158,122,0.4);border-radius:50%;"></div>`,
      className: '',
      iconSize: [12, 12],
      iconAnchor: [6, 6],
    });

    const endIcon = L.divIcon({
      html: `<div style="width:12px;height:12px;background:#b54b4b;border:2px solid rgba(181,75,75,0.4);border-radius:50%;"></div>`,
      className: '',
      iconSize: [12, 12],
      iconAnchor: [6, 6],
    });

    L.marker([first.lat, first.lng], { icon: startIcon }).addTo(map);
    L.marker([last.lat, last.lng], { icon: endIcon }).addTo(map);

    // Tooltip showing total shows
    const totalShows = TOUR_STOPS.reduce((sum, s) => sum + s.shows, 0);
    void totalShows; // 暂时保留计算，后续可添加 tooltip 显示

    // Show city names along the route
    TOUR_STOPS.forEach((stop) => {
      const cityLabel = L.marker([stop.lat, stop.lng], {
        icon: L.divIcon({
          html: `<div style="
            font-size:9px;
            color:#d4b886;
            font-family:'Times New Roman',serif;
            white-space:nowrap;
            text-shadow:0 1px 4px rgba(0,0,0,0.8);
            background:rgba(26,21,18,0.7);
            padding:2px 6px;
            border-radius:4px;
            border:1px solid rgba(212,184,134,0.15);
          ">${stop.name}</div>`,
          className: '',
          iconSize: [0, 0],
          iconAnchor: [30, 10],
        }),
      }).addTo(map);
      lines.push(cityLabel as unknown as L.Polyline);
    });

    // Legend group for tour route
    const legendControl = new L.Control({ position: 'bottomright' });
    legendControl.onAdd = () => {
      const div = L.DomUtil.create('div', '');
      div.innerHTML = `
        <div style="
          background:rgba(45,38,33,0.9);
          border:1px solid rgba(212,184,134,0.15);
          border-radius:10px;
          padding:8px 12px;
          font-size:10px;
          color:#ece3d3;
          backdrop-filter:blur(8px);
          max-width:180px;
          line-height:1.5;
        ">
          <div style="font-weight:600;color:#d4b886;margin-bottom:4px;font-family:'Times New Roman',serif;">
            🎫 FEAR AND DREAMS
          </div>
          <div style="color:#b5aa9a;">
            ${TOUR_STOPS.length} 城 · ${totalShows} 场
          </div>
          <div style="color:#7a7166;font-size:9px;margin-top:2px;">
            ${TOUR_STOPS[0].period.split('–')[0]} — ${TOUR_STOPS[TOUR_STOPS.length - 1].period.split('–')[1] || TOUR_STOPS[TOUR_STOPS.length - 1].period}
          </div>
        </div>
      `;
      return div;
    };
    legendControl.addTo(map);

    // Toggle visibility on zoom (show only when zoomed in enough)
    const handleZoom = () => {
      const zoom = map.getZoom();
      const opacity = Math.min(1, Math.max(0, (zoom - 2) / 4));
      lines.forEach((l) => {
        if (l.setStyle) l.setStyle({ opacity: opacity * 0.35 });
      });
    };
    map.on('zoomend', handleZoom);

    return () => {
      lines.forEach((l) => { if (l.remove) l.remove(); });
      map.off('zoomend', handleZoom);
    };
  }, [map]);

  return null;
}