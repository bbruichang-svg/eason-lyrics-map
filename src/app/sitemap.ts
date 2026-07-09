import type { MetadataRoute } from 'next';
import { LOCATIONS } from '@/data/locations';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://eason-map.vercel.app';
  const now = new Date();

  const placeRoutes = LOCATIONS.map((loc) => ({
    url: `${base}/place/${loc.id}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  return [
    { url: base, lastModified: now, changeFrequency: 'daily' as const, priority: 1.0 },
    { url: `${base}/login`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.3 },
    ...placeRoutes,
  ];
}
