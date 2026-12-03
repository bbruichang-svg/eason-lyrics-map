import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/profile', '/checkin'],
    },
    sitemap: 'https://eason-map.vercel.app/sitemap.xml',
  };
}
