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