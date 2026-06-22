'use client';

import { useMemo } from 'react';
import type { MapMarker } from '@/components/LeafletMap';

export interface Cluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  markers: MapMarker[];
}

/**
 * 将标记聚类：当缩放级别 ≤ 3 时强制聚合，
 * 同一格子（gridSize度）内的标记合并为一个簇
 */
export function useClusterMarkers(
  markers: MapMarker[],
  zoom: number
): { clusters: Cluster[]; maxZoom: boolean } {
  return useMemo(() => {
    if (markers.length === 0) return { clusters: [], maxZoom: true };

    // 缩放 ≥ 10 时不再聚类
    if (zoom >= 10) {
      return {
        clusters: markers.map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, count: 1, markers: [m] })),
        maxZoom: true,
      };
    }

    // 根据缩放动态调整网格大小
    const size = Math.max(3, 20 - zoom * 1.5);

    const grid = new Map<string, Cluster>();

    for (const m of markers) {
      const gx = Math.floor(m.lat / size);
      const gy = Math.floor(m.lng / size);
      const key = `${gx}:${gy}`;

      if (grid.has(key)) {
        const cluster = grid.get(key)!;
        cluster.count++;
        cluster.markers.push(m);
        // 簇位置取平均
        cluster.lat = cluster.markers.reduce((s, mm) => s + mm.lat, 0) / cluster.markers.length;
        cluster.lng = cluster.markers.reduce((s, mm) => s + mm.lng, 0) / cluster.markers.length;
      } else {
        grid.set(key, {
          id: `cluster-${key}`,
          lat: m.lat,
          lng: m.lng,
          count: 1,
          markers: [m],
        });
      }
    }

    return { clusters: Array.from(grid.values()), maxZoom: false };
  }, [markers, zoom]);
}