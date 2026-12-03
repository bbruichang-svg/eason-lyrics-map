import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Decode a dynamic-route param that may arrive URL-encoded.
 * Next.js 16 hands App Router dynamic params verbatim (e.g. "%E5%AF%8C%E5%A3%AB"
 * for "富士山"), so any slug lookup must decode first.
 */
export function decodeRouteParam(value: string): string {
  if (!value || !value.includes('%')) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Haversine great-circle distance between two lat/lng points, in meters.
 * Used to verify a "real" check-in is actually within range of the landmark
 * (the advertised ≤500 m GPS check-in).
 */
export function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}